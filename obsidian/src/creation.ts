/**
 * « Nouveau sujet / action / réunion… » — the one place Cairn still refuses.
 *
 * Obsidian has no hook before a write (ADR-0018): a subject created from the
 * file explorer cannot be stopped. The plugin's own creation path can, and
 * does — the same `canOpenProject` as the application, the same choice to
 * make: which subject to pause. Anything that slips past is caught by the
 * signals instead (`signals.ts`).
 */
import { type App, Modal, Notice, Setting, SuggestModal } from 'obsidian'
import {
  canOpenProject,
  type EntityType,
  newEntity,
  type Project,
  type Refusal,
  type Translator,
  TYPES,
} from './core'
import type { EntityStore } from './store'

export class TypeSuggest extends SuggestModal<EntityType> {
  #t: Translator
  #choose: (type: EntityType) => void

  constructor(app: App, t: Translator, choose: (type: EntityType) => void) {
    super(app)
    this.#t = t
    this.#choose = choose
    this.setPlaceholder(t('cairn.new.placeholder'))
  }

  getSuggestions(query: string): EntityType[] {
    const q = query.toLowerCase()
    return TYPES.filter(
      (type) => this.#t(`type.${type}`).toLowerCase().includes(q) || type.includes(q),
    )
  }

  renderSuggestion(type: EntityType, el: HTMLElement): void {
    el.setText(this.#t(`type.${type}`))
  }

  onChooseSuggestion(type: EntityType): void {
    this.#choose(type)
  }
}

export class TitleModal extends Modal {
  #title = ''

  constructor(app: App, t: Translator, heading: string, submit: (title: string) => void) {
    super(app)
    this.setTitle(heading)
    const go = () => {
      const title = this.#title.trim()
      if (!title) return
      this.close()
      submit(title)
    }
    new Setting(this.contentEl).setName(t('cairn.new.title')).addText((x) => {
      x.onChange((v) => {
        this.#title = v
      })
      x.inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') go()
      })
      window.setTimeout(() => x.inputEl.focus(), 0)
    })
    new Setting(this.contentEl).addButton((b) =>
      b.setButtonText(t('cairn.new.create')).setCta().onClick(go),
    )
  }
}

/** The refusal, with the subjects to pause listed least-recently-touched first. */
export class RefusalModal extends Modal {
  constructor(
    app: App,
    t: Translator,
    refusal: Refusal,
    title: string,
    pause: (p: Project) => Promise<void>,
  ) {
    super(app)
    this.setTitle(t('cairn.refusal.title', { actifs: refusal.actifs }))
    this.contentEl.createEl('p', {
      text: t('cairn.refusal.body', { limite: refusal.limite, titre: title }),
    })
    for (const p of refusal.aLiberer) {
      new Setting(this.contentEl)
        .setName(p.title)
        .setDesc(p.modified)
        .addButton((b) =>
          b.setButtonText(t('cairn.refusal.pause')).onClick(async () => {
            this.close()
            await pause(p)
          }),
        )
    }
  }
}

/**
 * The whole flow: type, title, refusal if any, then the note opened.
 *
 * After a pause the creation resumes by itself — the refusal asked for a
 * choice, not for starting over.
 */
export function startCreation(
  app: App,
  t: Translator,
  store: EntityStore,
  limit: () => number,
  preset?: EntityType,
): void {
  const withType = (type: EntityType) =>
    new TitleModal(app, t, t(`type.${type}`), (title) => void create(type, title)).open()

  const create = async (type: EntityType, title: string): Promise<void> => {
    if (type === 'projet') {
      const refusal = canOpenProject(await store.all(), limit())
      if (refusal) {
        new RefusalModal(app, t, refusal, title, async (p) => {
          const file = store.fileOf(p.id)
          if (file)
            await store.update(file, (e) => ({ ...e, status: 'en-pause' }) as typeof e)
          await create(type, title)
        }).open()
        return
      }
    }
    try {
      const file = await store.create(newEntity(type, title, store.takenPaths()))
      await app.workspace.getLeaf(false).openFile(file)
    } catch (e) {
      new Notice(e instanceof Error ? e.message : String(e))
    }
  }

  if (preset) withType(preset)
  else new TypeSuggest(app, t, withType).open()
}
