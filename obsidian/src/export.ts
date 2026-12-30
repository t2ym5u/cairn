/**
 * Export to Word (`.docx`), as the application does it.
 *
 * Obsidian prints a note to PDF on its own; what it does not do is a Word
 * document of several notes, laid out for paper, with the query blocks
 * replaced by their result. The application's pieces do all of it — the
 * document model (`build`), the paper form of a `hub` block, the `docx`
 * writer — and run here unchanged: the writer is plain JavaScript, nothing
 * leaves the machine.
 *
 * The file lands in `_exports/` of the vault, where one already looks, and
 * opens in its application.
 */
import { type App, Modal, Notice, Setting, TFile } from 'obsidian'
import {
  buildExport,
  type Entity,
  exportFileName,
  hubToPaper,
  type IndexPort,
  messageOf,
  resolveBlocks,
  toDocx,
  type Translator,
} from './core'
import { run } from './node/process'
import { aggregate, search } from './query'
import type { EntityStore } from './store'

const EXPORT_FOLDER = '_exports'

/** What can put itself on paper: a `hub` block becomes its table or list. */
const HUB_PAPER = {
  claims: (info: string) => info.split(/\s+/)[0] === 'hub',
  toPaper: hubToPaper,
}

export class ExportModal extends Modal {
  #store: EntityStore
  #t: Translator
  #files: TFile[]
  #root: () => string

  constructor(
    app: App,
    t: Translator,
    store: EntityStore,
    files: TFile[],
    selection: string,
    vaultRoot: () => string,
  ) {
    super(app)
    this.#store = store
    this.#t = t
    this.#files = files.filter((f) => f.extension === 'md')
    this.#root = vaultRoot
    this.setTitle(t('export.title'))

    let title = this.#files.length === 1 ? this.#files[0].basename : selection
    let groupBy = this.#files.length > 1
    let resolve = true

    this.contentEl.createEl('p', {
      text: t('export.count', { n: this.#files.length }),
      cls: 'cairn-muted',
    })
    new Setting(this.contentEl).setName(t('export.documentTitle')).addText((x) =>
      x.setValue(title).onChange((v) => {
        title = v
      }),
    )
    new Setting(this.contentEl).setName(t('export.groupBy')).addToggle((tg) =>
      tg.setValue(groupBy).onChange((v) => {
        groupBy = v
      }),
    )
    new Setting(this.contentEl)
      .setName(t('export.resolveBlocks'))
      .setDesc(t('export.resolveBlocksHelp'))
      .addToggle((tg) =>
        tg.setValue(resolve).onChange((v) => {
          resolve = v
        }),
      )
    new Setting(this.contentEl).addButton((b) =>
      b
        .setButtonText(t('export.docx'))
        .setCta()
        .onClick(async () => {
          b.setDisabled(true)
          try {
            const path = await this.#write(
              title.trim() || selection,
              selection,
              groupBy,
              resolve,
            )
            new Notice(t('export.written', { chemin: path }))
            this.close()
            await run('open', [path], { cwd: this.#root() })
          } catch (e) {
            new Notice(messageOf(e, t), 8000)
            b.setDisabled(false)
          }
        }),
    )
  }

  async #write(
    title: string,
    selection: string,
    groupBy: boolean,
    resolve: boolean,
  ): Promise<string> {
    const notes: Entity[] = await Promise.all(this.#files.map((f) => this.#store.read(f)))
    if (resolve) {
      const all = await this.#store.all()
      const index = {
        chercher: async (c: Parameters<typeof search>[1]) =>
          search(all, c).map((entity) => ({ entity, score: 1 })),
        agreger: async (c: Parameters<typeof aggregate>[1]) => aggregate(all, c),
      }
      for (const n of notes)
        n.content = await resolveBlocks(
          n.content,
          [HUB_PAPER],
          index as unknown as IndexPort,
        )
    }
    const doc = buildExport(notes, {
      titre: title,
      locale: this.#t('cairn.dateLocale').startsWith('fr') ? 'fr' : 'en',
      groupBy,
      selection,
    })
    const bytes = await toDocx(doc)
    if (!this.app.vault.getAbstractFileByPath(EXPORT_FOLDER))
      await this.app.vault.createFolder(EXPORT_FOLDER)
    const path = `${EXPORT_FOLDER}/${exportFileName(doc.titre, 'docx')}`
    const existing = this.app.vault.getAbstractFileByPath(path)
    const data = bytes.slice().buffer
    if (existing instanceof TFile) await this.app.vault.modifyBinary(existing, data)
    else await this.app.vault.createBinary(path, data)
    return path
  }
}
