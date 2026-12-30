/**
 * Housekeeping: put away what is settled, list the attachments nothing cites.
 *
 * Proposals, never gestures done alone — moving and removing files are the
 * two operations it would be worst to get wrong in silence.
 *
 * - **Archiving** uses the application's rule (`archivable`: settled subjects
 *   and actions untouched for 180 days) and moves each note under `archive/`
 *   through Obsidian, which rewrites the links that pointed to it. Live
 *   actions attached to what leaves are named, not dragged along.
 * - **Orphan attachments** come from Obsidian's own link table rather than
 *   the application's regular expressions: `![[schema.png]]` is how Obsidian
 *   writes an image, and only Obsidian resolves it the way it displays it.
 *   They go to the system trash, where the Finder can still get them back.
 */
import { ItemView, type TFile, type WorkspaceLeaf } from 'obsidian'
import {
  ARCHIVE_FOLDER,
  archivable,
  archivePath,
  AUDIO_FOLDER,
  type Entity,
  isMeeting,
  leftBehind,
  type Translator,
} from './core'
import type { Journal } from './journal'
import type { EntityStore } from './store'

export const HOUSEKEEPING_VIEW = 'cairn-housekeeping'

/** Settled long enough to put away. Same delay as the application. */
const ARCHIVE_AFTER_DAYS = 180

/**
 * Non-note files that no note links to, and that no meeting holds as its
 * recording. Pure: the link table is passed in, as Obsidian keeps it.
 */
export function orphanAttachments(
  files: string[],
  resolvedLinks: Record<string, Record<string, number>>,
  recordings: string[],
): string[] {
  const cited = new Set<string>()
  for (const targets of Object.values(resolvedLinks)) {
    for (const target of Object.keys(targets)) cited.add(target)
  }
  const kept = new Set(recordings)
  return files
    .filter((f) => !f.endsWith('.md') && !f.endsWith('.base') && !f.endsWith('.canvas'))
    .filter((f) => !cited.has(f) && !kept.has(f))
    .filter((f) => !f.startsWith(`${AUDIO_FOLDER}/`) && !f.startsWith('_exports/'))
    .sort()
}

export interface HousekeepingHost {
  t: Translator
  store: EntityStore
  journal: Journal
}

export class HousekeepingView extends ItemView {
  #host: HousekeepingHost
  #kept = new Set<string>()

  constructor(leaf: WorkspaceLeaf, host: HousekeepingHost) {
    super(leaf)
    this.#host = host
  }

  getViewType(): string {
    return HOUSEKEEPING_VIEW
  }

  getDisplayText(): string {
    return this.#host.t('housekeeping.title')
  }

  getIcon(): string {
    return 'archive'
  }

  async onOpen(): Promise<void> {
    await this.render()
  }

  async render(): Promise<void> {
    const { t, store } = this.#host
    const entities = await store.all()
    const root = this.contentEl
    root.empty()
    root.addClass('cairn-view')
    root.createEl('h2', { text: t('housekeeping.title') })
    root.createEl('p', { text: t('housekeeping.intro'), cls: 'cairn-muted' })

    this.#archiveSection(root, entities)
    this.#orphanSection(root, entities)
  }

  #archiveSection(root: HTMLElement, entities: Entity[]): void {
    const { t } = this.#host
    root.createEl('h3', { text: t('housekeeping.toArchive') })
    root.createEl('p', {
      text: t('housekeeping.toArchiveHint', { jours: ARCHIVE_AFTER_DAYS }).replace(
        /`/g,
        '',
      ),
      cls: 'cairn-muted',
    })
    const candidates = archivable(entities, ARCHIVE_AFTER_DAYS)
    if (!candidates.length) {
      root.createEl('p', { text: t('housekeeping.nothingToArchive') })
      return
    }
    const chosen = () => candidates.filter((e) => !this.#kept.has(e.id))
    const list = root.createEl('ul', { cls: 'cairn-review-list' })
    for (const e of candidates) {
      const li = list.createEl('li')
      const box = li.createEl('input', { type: 'checkbox' })
      box.checked = !this.#kept.has(e.id)
      box.addEventListener('change', () => {
        if (box.checked) this.#kept.delete(e.id)
        else this.#kept.add(e.id)
        void this.render()
      })
      li.createSpan({ text: ` ${e.title} ` })
      li.createSpan({ text: e.modified, cls: 'cairn-muted' })
    }
    const orphaned = leftBehind(
      entities,
      chosen().map((e) => e.id),
    )
    if (orphaned.length) {
      root.createEl('p', {
        text: t('housekeeping.leftBehind', { n: orphaned.length }),
        cls: 'cairn-alert',
      })
    }
    const go = root.createEl('button', {
      text: t('housekeeping.archive', { n: chosen().length }),
      cls: 'mod-cta',
    })
    go.disabled = !chosen().length
    go.addEventListener('click', async () => {
      go.disabled = true
      await this.#archive(chosen())
      await this.render()
    })
  }

  async #archive(entities: Entity[]): Promise<void> {
    const { store, journal } = this.#host
    if (!this.app.vault.getAbstractFileByPath(ARCHIVE_FOLDER)) {
      await this.app.vault.createFolder(ARCHIVE_FOLDER)
    }
    for (const e of entities) {
      const file = store.fileOf(e.id)
      if (!file) continue
      const to = archivePath(e.id)
      const folder = to.split('/').slice(0, -1).join('/')
      if (!this.app.vault.getAbstractFileByPath(folder))
        await this.app.vault.createFolder(folder)
      // Obsidian rewrites the links; undoing moves the note back the same way.
      await this.app.fileManager.renameFile(file, to)
      await journal.log({ kind: 'move', id: e.id, to, links: [] })
    }
  }

  #orphanSection(root: HTMLElement, entities: Entity[]): void {
    const { t, journal } = this.#host
    root.createEl('h3', { text: t('housekeeping.orphans') })
    root.createEl('p', { text: t('housekeeping.orphansHelp'), cls: 'cairn-muted' })
    const recordings = entities
      .filter(isMeeting)
      .flatMap((m) => (m.audio ? [m.audio] : []))
    const files = this.app.vault.getFiles()
    const found = orphanAttachments(
      files.map((f) => f.path),
      this.app.metadataCache.resolvedLinks,
      recordings,
    )
    if (!found.length) {
      root.createEl('p', { text: t('housekeeping.noOrphan') })
      return
    }
    const list = root.createEl('ul')
    for (const path of found) list.createEl('li', { text: path })
    const go = root.createEl('button', {
      text: t('housekeeping.delete', { n: found.length }),
    })
    go.addEventListener('click', async () => {
      go.disabled = true
      for (const path of found) {
        const file = files.find((f) => f.path === path) as TFile | undefined
        if (!file) continue
        // The system trash, not a deletion: the Finder can still bring it back.
        await this.app.vault.trash(file, true)
        await journal.log({ kind: 'delete', id: path })
      }
      await this.render()
    })
  }
}
