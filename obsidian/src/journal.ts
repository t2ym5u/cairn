/**
 * The journal of operations, and undoing the last one.
 *
 * The application's format and rules (`journal.ts`, `undo.ts` of its domain):
 * one JSON line per operation, carrying the identifiers it touched, capped at
 * two thousand entries; an undo that would destroy work done since refuses.
 *
 * What the plugin logs is what it does to several notes at once, or moves:
 * an extraction, an archive, attachments sent to the trash. A single field
 * changed in a review is not logged — Obsidian's own file history covers it.
 */
import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type App, Modal, Notice, Setting, TFile } from 'obsidian'
import {
  describeOperation,
  type Entry,
  isRefusal,
  type JournalOperation,
  parseJournal,
  prune,
  repair,
  serialiseEntry,
  type Translator,
} from './core'
import { dataDir } from './node/datadir'

const FILE = 'journal.jsonl'

export class Journal {
  #app: App
  #root: () => string

  constructor(app: App, vaultRoot: () => string) {
    this.#app = app
    this.#root = vaultRoot
  }

  async #path(): Promise<string> {
    return join(await dataDir(this.#root()), FILE)
  }

  /** Never throws: losing a log line must not lose the operation. */
  async log(op: JournalOperation): Promise<void> {
    try {
      await appendFile(
        await this.#path(),
        serialiseEntry({ at: new Date().toISOString(), op }),
      )
    } catch (e) {
      console.error('Cairn: journal', e)
    }
  }

  async entries(): Promise<Entry[]> {
    try {
      return parseJournal(await readFile(await this.#path(), 'utf8'))
    } catch {
      return []
    }
  }

  /** Undoes the last entry if it safely can; says why not otherwise. */
  async undoLast(t: Translator): Promise<void> {
    const all = await this.entries()
    const exists = (id: string) => this.#app.vault.getAbstractFileByPath(id) !== null
    const fix = repair(all, exists)
    if (isRefusal(fix)) {
      new Notice(t(`cairn.undo.${fix.reason}`), 8000)
      return
    }
    switch (fix.kind) {
      case 'renommer': {
        const file = this.#app.vault.getAbstractFileByPath(fix.de)
        // Obsidian rewrites the links that followed the note, as it did on the way out.
        if (file) await this.#app.fileManager.renameFile(file, fix.vers)
        break
      }
      case 'supprimer':
        for (const id of fix.ids) {
          const file = this.#app.vault.getAbstractFileByPath(id)
          if (file instanceof TFile) await this.#app.vault.trash(file, true)
        }
        break
      case 'recreer':
        await this.#app.vault.create(fix.id, fix.content)
        break
      default:
        new Notice(t('cairn.undo.irreversible'), 8000)
        return
    }
    const last = all.at(-1)
    if (last) await this.log({ kind: 'undo', quoi: describeOperation(last.op) })
    await this.#trim()
    new Notice(t('cairn.undo.done'))
  }

  async #trim(): Promise<void> {
    const all = await this.entries()
    const kept = prune(all)
    if (kept.length < all.length)
      await writeFile(await this.#path(), kept.map(serialiseEntry).join(''))
  }
}

export class JournalModal extends Modal {
  constructor(app: App, t: Translator, entries: Entry[], undo: () => Promise<void>) {
    super(app)
    this.setTitle(t('cairn.journal'))
    if (!entries.length) {
      this.contentEl.createEl('p', { text: t('cairn.journal.empty'), cls: 'cairn-muted' })
      return
    }
    new Setting(this.contentEl).addButton((b) =>
      b.setButtonText(t('cairn.undo')).onClick(async () => {
        this.close()
        await undo()
      }),
    )
    const ul = this.contentEl.createEl('ul', { cls: 'cairn-journal' })
    for (const e of entries.slice(-50).reverse()) {
      const li = ul.createEl('li')
      li.createSpan({
        text: new Date(e.at).toLocaleString(t('cairn.dateLocale')),
        cls: 'cairn-muted',
      })
      li.createSpan({ text: ` ${describeOperation(e.op)}` })
    }
  }
}
