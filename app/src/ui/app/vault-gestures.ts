/**
 * Gestures that rewrite several notes at once: renaming or moving a note with
 * its inbound links, renaming a tag or a domain everywhere, setting a field on
 * a selection, deleting, archiving, and undoing the last of them.
 *
 * Each one logs itself in the journal, which is what makes it undoable from
 * inside the application.
 */
import { ref, type Ref } from 'vue'
import { plan, revert, type BulkField } from '../../domain/bulk'
import { freeId } from '../../domain/creation'
import { renameTag } from '../../domain/fields'
import { toEntity, toFile } from '../../domain/frontmatter'
import { forget, renameIn, type Trail } from '../../domain/history'
import { resolveReferences } from '../../domain/references'
import { replaceLinks, retarget } from '../../domain/rename'
import type { Entity } from '../../domain/types'
import { merge, without } from '../../domain/vault'
import { archivePath, isArchived } from '../../features/housekeeping/domain/archive'
import { orphans as findOrphans } from '../../features/housekeeping/domain/orphans'
import { describeOperation, folderOf } from '../../features/journal/domain/journal'
import { isRefusal, repair } from '../../features/journal/domain/undo'
import { drop, persist, type VaultState } from './vault-state'

/** What the gestures touch beyond the vault itself. */
export interface GestureHost {
  openIds: Ref<string[]>
  active: Ref<string | undefined>
  /** Closes a tab, activating its neighbour. */
  close: (id: string) => void
  trail: Ref<Trail>
  /** The domain filter, which follows a domain that is renamed. */
  activeArea: Ref<string>
}

const fileName = (id: string) => id.split('/').pop()!.replace(/\.md$/i, '')

export function useVaultGestures(s: VaultState, host: GestureHost) {
  /**
   * Renames a note and, when its path changes, **rewrites every link pointing
   * at it**. Without that rewrite, moving a note would silently break every
   * reference to it.
   */
  async function renameNote(entity: Entity, title: string, folder?: string) {
    try {
      const plat = s.platform.value!
      const pris = s.entities.value.filter((e) => e.id !== entity.id).map((e) => e.id)
      const newId = freeId(entity.type, title, pris, folder)
      const deplace = newId !== entity.id

      if (!deplace) {
        await persist(s, { ...entity, title })
        void plat.journal.consigner({
          kind: 'rename',
          id: entity.id,
          to: newId,
          links: [],
        })
        s.error.value = undefined
        return
      }

      // Collect the referrers BEFORE moving: afterwards the index can no
      // longer find them under the old identifier.
      const referents = await plat.index.backlinks(entity.id)

      const written = await plat.vault.write({ ...entity, id: newId, title })
      /*
       * The note, its tab and the trail follow the new name BEFORE the old
       * file goes. Removing it notifies the vault's watcher, which closes the
       * tab of any note it cannot find: done the other way round, the renamed
       * note lost its tab and the view fell back on the dashboard.
       */
      s.entities.value = merge(without(s.entities.value, entity.id), written)
      host.trail.value = renameIn(host.trail.value, entity.id, newId)
      host.openIds.value = host.openIds.value.map((id) => (id === entity.id ? newId : id))
      if (host.active.value === entity.id) host.active.value = newId
      await plat.vault.remove(entity.id)
      await plat.index.without(entity.id)
      await plat.index.majEntite(written)

      /*
       * Both halves of a reference, gathered before anything is written.
       *
       * The body comes from the index, which only knows about wikilinks; the
       * fields come from the in-memory list, because `projet:` is a path and
       * never was a link. A note can refer through both, so it is collected
       * once and written once: two writes would see the second overwrite the
       * first with a copy made before it.
       */
      const pending = new Map<string, Entity>()
      for (const referent of referents) {
        const content = replaceLinks(referent.content, entity.id, newId)
        if (content !== referent.content)
          pending.set(referent.id, { ...referent, content })
      }
      for (const other of s.entities.value) {
        if (other.id === newId) continue
        const moved = retarget(pending.get(other.id) ?? other, entity.id, newId)
        if (moved) pending.set(moved.id, moved)
      }

      const rewritten: string[] = []
      for (const update of pending.values()) {
        const saved = await persist(s, update)
        rewritten.push(saved.id)
      }

      void plat.journal.consigner({
        kind: folderOf(entity.id) === folderOf(newId) ? 'rename' : 'move',
        id: entity.id,
        to: newId,
        links: rewritten,
      })

      s.error.value = undefined
    } catch (e) {
      s.report(e)
    }
  }

  /**
   * Renames or merges a tag across the whole vault. An empty target removes
   * it. Only the notes actually concerned are rewritten.
   */
  async function renameTagEverywhere(depuis: string, vers: string) {
    try {
      const touched = s.entities.value.filter((e) => e.tags.includes(depuis))
      for (const e of touched) {
        await persist(s, { ...e, tags: renameTag(e.tags, depuis, vers) })
      }
      if (touched.length) {
        void s.platform.value!.journal.consigner(
          vers.trim()
            ? {
                kind: 'tag-rename',
                from: depuis,
                to: vers.trim(),
                notes: touched.map((e) => e.id),
              }
            : { kind: 'tag-delete', from: depuis, notes: touched.map((e) => e.id) },
        )
      }
      s.error.value = undefined
    } catch (e) {
      s.report(e)
    }
  }

  /**
   * Moves a domain across the vault: rename, merge, split or remove.
   *
   * One function for the four, because they are one write. `ids` is what
   * makes a split possible — without it the only question one can ask is
   * « rename everything », and « ORS is actually three applications » has no
   * answer.
   */
  async function setAreaEverywhere(from: string, to: string, ids?: string[]) {
    try {
      const touched = s.entities.value.filter(
        (e) => (e.area ?? '').trim() === from && (!ids || ids.includes(e.id)),
      )
      for (const e of touched) {
        // `undefined`, never `''`: an empty string would write `domaine:` with
        // nothing after it, and that is a value, not an absence.
        await persist(s, { ...e, area: to || undefined })
      }
      if (touched.length) {
        void s.platform.value!.journal.consigner({
          kind: 'area-set',
          from,
          to,
          notes: touched.map((e) => e.id),
        })
      }
      // The filter was pointing at a domain that no longer exists.
      if (host.activeArea.value === from && !ids) host.activeArea.value = to
      s.error.value = undefined
    } catch (e) {
      s.report(e)
    }
  }

  /**
   * Sets one field on a selection from the sidebar.
   *
   * Written straight to the vault and **not** through `write()`: formatting
   * the body or respawning a recurring action is right for the note one is
   * editing, and a surprise on two hundred notes one only meant to attach. The
   * change is a frontmatter field; nothing else is touched.
   *
   * Returns whether something was written, so the sidebar knows to let go of
   * its selection.
   */
  async function bulkSet(
    ids: string[],
    field: BulkField,
    value: string,
  ): Promise<boolean> {
    const chosen = s.entities.value.filter((e) => ids.includes(e.id))
    const p = plan(chosen, field, value)
    try {
      for (const entity of p.written) await persist(s, entity)
      if (p.changes.length) {
        void s.platform.value!.journal.consigner({
          kind: 'bulk-set',
          field,
          to: value,
          changes: p.changes,
        })
      }
      s.error.value = undefined
      // What did not change is said too: « 40 written » on a selection of 60
      // leaves one wondering about the other twenty.
      s.message.value = [
        s.t('bulk.written', { n: p.written.length }),
        p.unchanged.length ? s.t('bulk.unchanged', { n: p.unchanged.length }) : '',
        p.skipped.length ? s.t('bulk.skipped', { n: p.skipped.length }) : '',
      ]
        .filter(Boolean)
        .join(' · ')
      return true
    } catch (e) {
      // Notes written before the failure stay written, and are in `entities`;
      // the log only hears of a gesture that went through.
      s.report(e)
      return false
    }
  }

  async function deleteNote(id: string) {
    try {
      // The content is read **before** the deletion: it is what makes the
      // operation undoable from inside the application.
      const before = s.entities.value.find((e) => e.id === id)
      await drop(s, id)
      host.close(id)
      host.trail.value = forget(host.trail.value, id)
      void s.platform.value!.journal.consigner({
        kind: 'delete',
        id,
        content: before ? toFile(before) : undefined,
      })
      s.error.value = undefined
    } catch (e) {
      s.report(e)
    }
  }

  /**
   * Undoes the last logged operation.
   *
   * The decision — what, and whether it still can be — lives in
   * `journal/domain/undo.ts` and is tested there. What is left here is the
   * doing: each repair is the inverse of a path that already exists above.
   */
  async function undoLast(): Promise<string | null> {
    const plat = s.platform.value!
    const entryList = await plat.journal.readEntries()
    const exists = (id: string) => s.entities.value.some((e) => e.id === id)
    const r = repair(entryList, exists)

    if (isRefusal(r)) return r.reason

    try {
      switch (r.kind) {
        case 'renommer': {
          const note = s.entities.value.find((e) => e.id === r.de)
          if (!note) return 'stale'
          await renameNote(note, fileName(r.vers), folderOf(r.vers) || undefined)
          break
        }
        case 'recreer': {
          const back = toEntity(r.id, r.content, new Date().toISOString())
          const ids = [...s.entities.value.map((e) => e.id), r.id]
          await persist(s, resolveReferences(back, ids))
          break
        }
        case 'retablirDomaine': {
          for (const id of r.notes) {
            const note = s.entities.value.find((e) => e.id === id)
            if (note) await persist(s, { ...note, area: r.area || undefined })
          }
          break
        }
        case 'restaurer': {
          for (const change of r.changes) {
            const note = s.entities.value.find((e) => e.id === change.id)
            const back = note && revert(note, r.field, change)
            if (back) await persist(s, back)
          }
          break
        }
        case 'retablirTag': {
          for (const id of r.notes) {
            const note = s.entities.value.find((e) => e.id === id)
            if (!note) continue
            const tags = [
              ...new Set([...note.tags.filter((x) => x !== r.retirer), r.tag]),
            ]
            await persist(s, { ...note, tags })
          }
          break
        }
        case 'supprimer': {
          for (const id of r.ids) {
            await drop(s, id)
            host.close(id)
          }
          break
        }
      }
      void plat.journal.consigner({
        kind: 'undo',
        quoi: describeOperation(entryList.at(-1)!.op),
      })
      s.error.value = undefined
      // « 40 notes changed » would still be on screen, now saying the opposite.
      s.message.value = undefined
      return null
    } catch (e) {
      s.report(e)
      return 'stale'
    }
  }

  /* ------------------------------------------------------------ housekeeping */

  const orphans = ref<string[]>([])

  /**
   * Lists attachments nothing points at.
   *
   * Computed on demand rather than kept current: it walks the whole vault, and
   * nothing depends on it being fresh between two visits to the view.
   */
  async function surveyOrphans() {
    try {
      const fileList = await s.platform.value!.vault.listerFichiers()
      orphans.value = findOrphans(
        fileList,
        s.entities.value.map((e) => e.content),
        s.entities.value
          .map((e) => (e as { audio?: string }).audio)
          .filter((a): a is string => !!a),
      )
    } catch (e) {
      s.report(e)
    }
  }

  /**
   * Archives notes: a **move**, so their inbound links are rewritten, exactly
   * as for any other move. That reuse is the reason archiving is a folder and
   * not a flag.
   */
  async function archive(ids: string[]) {
    for (const id of ids) {
      const note = s.entities.value.find((e) => e.id === id)
      if (!note || isArchived(id)) continue
      const target = archivePath(id)
      await renameNote(note, note.title, folderOf(target) || undefined)
    }
  }

  async function deleteFiles(paths: string[]) {
    try {
      for (const path of paths) await s.platform.value!.vault.remove(path)
      orphans.value = orphans.value.filter((f) => !paths.includes(f))
      s.error.value = undefined
    } catch (e) {
      s.report(e)
    }
  }

  return {
    renameNote,
    renameTagEverywhere,
    setAreaEverywhere,
    bulkSet,
    deleteNote,
    undoLast,
    orphans,
    surveyOrphans,
    archive,
    deleteFiles,
  }
}
