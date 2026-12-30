/**
 * Demo data: the application's demo vault, written into this one on request.
 *
 * Everything in it is invented, and `LISEZ-MOI` says so — the point is that
 * the dashboard, the Gantt, the review and the indicators have something to
 * show on a fresh vault. Dates are relative to the day it is added, so the
 * demo is never a month stale.
 *
 * Two gestures, both asked for and both shown before they happen: adding
 * never overwrites a note that exists, and removing sends the demo paths to
 * the system trash, where the Finder can still bring them back.
 */
import { type App, Modal, Notice, Setting, TFile } from 'obsidian'
import { type DemoFile, demoVault, type Translator } from './core'

const localeOf = (t: Translator) => (t('cairn.dateLocale').startsWith('fr') ? 'fr' : 'en')

/** Demo files whose path is still free in the vault. Pure. */
export const missing = (files: DemoFile[], exists: (path: string) => boolean) =>
  files.filter((f) => !exists(f.path))

class ConfirmModal extends Modal {
  constructor(
    app: App,
    title: string,
    intro: string,
    paths: string[],
    cta: string,
    go: () => Promise<void>,
  ) {
    super(app)
    this.setTitle(title)
    this.contentEl.createEl('p', { text: intro, cls: 'cairn-muted' })
    const list = this.contentEl.createEl('ul', { cls: 'cairn-review-list' })
    for (const p of paths) list.createEl('li', { text: p })
    new Setting(this.contentEl).addButton((b) =>
      b
        .setButtonText(cta)
        .setCta()
        .onClick(async () => {
          b.setDisabled(true)
          await go()
          this.close()
        }),
    )
  }
}

async function ensureFolder(app: App, path: string): Promise<void> {
  const folder = path.split('/').slice(0, -1).join('/')
  if (folder && !app.vault.getAbstractFileByPath(folder))
    await app.vault.createFolder(folder)
}

export function addDemo(app: App, t: Translator): void {
  const exists = (p: string) => app.vault.getAbstractFileByPath(p) !== null
  const todo = missing(demoVault(new Date(), localeOf(t)), exists)
  new ConfirmModal(
    app,
    t('cairn.demo.add'),
    t('cairn.demo.addIntro', { n: todo.length }),
    todo.map((f) => f.path),
    t('cairn.demo.confirmAdd'),
    async () => {
      for (const f of todo) {
        await ensureFolder(app, f.path)
        await app.vault.create(f.path, f.content)
      }
      new Notice(t('cairn.demo.added', { n: todo.length }))
      const readme = app.vault.getAbstractFileByPath('LISEZ-MOI.md')
      if (readme instanceof TFile) await app.workspace.getLeaf(false).openFile(readme)
    },
  ).open()
}

export function removeDemo(app: App, t: Translator): void {
  const present = demoVault(new Date(), localeOf(t))
    .map((f) => app.vault.getAbstractFileByPath(f.path))
    .filter((f): f is TFile => f instanceof TFile)
  if (!present.length) {
    new Notice(t('cairn.demo.none'))
    return
  }
  new ConfirmModal(
    app,
    t('cairn.demo.remove'),
    t('cairn.demo.removeIntro', { n: present.length }),
    present.map((f) => f.path),
    t('cairn.demo.confirmRemove'),
    async () => {
      for (const f of present) await app.vault.trash(f, true)
      new Notice(t('cairn.demo.removed', { n: present.length }))
    },
  ).open()
}
