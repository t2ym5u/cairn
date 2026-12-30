/**
 * Cairn, as an Obsidian plugin (ADR-0018).
 *
 * Obsidian edits, searches, renames and themes. The plugin brings what nobody
 * else does: typed creation that still refuses, the meeting loop with
 * transcription on this machine, runnable cells, and the signals that replace
 * the refusals Obsidian cannot enforce.
 */
import {
  FileSystemAdapter,
  Modal,
  Notice,
  Plugin,
  Setting,
  TFile,
  TFolder,
} from 'obsidian'
import { Cells, CLAIMED_LANGUAGES, runCommandLines } from './cells'
import { firstRefused, parseCommands } from './commands'
import { messageOf, type Translator } from './core'
import { CaptureModal, capture } from './capture'
import { addDemo, removeDemo } from './demo'
import { ExportModal } from './export'
import { HOUSEKEEPING_VIEW, HousekeepingView } from './housekeeping'
import { HubBlocks } from './hub'
import { Journal, JournalModal } from './journal'
import { MeaningSearch, Semantic } from './semantic'
import { startCreation } from './creation'
import { makeTranslator } from './i18n'
import { MeetingFlow } from './meeting/flow'
import { type CairnSettings, CairnSettingTab, normalise } from './settings'
import { SummaryModal, summaryLines } from './signals'
import { EntityStore } from './store'
import { REVIEW_VIEW, ReviewView } from './review'
import {
  DECISIONS_VIEW,
  DecisionsView,
  GANTT_VIEW,
  GanttView,
  INDICATORS_VIEW,
  IndicatorsView,
} from './views'
import { checks, machineProbe, WelcomeModal } from './welcome'

export default class CairnPlugin extends Plugin {
  config!: CairnSettings
  #t!: Translator
  #store!: EntityStore
  #status!: HTMLElement

  async onload(): Promise<void> {
    this.config = normalise(await this.loadData())
    const t = makeTranslator()
    const store = new EntityStore(this.app)
    this.#t = t
    this.#store = store
    const journal = new Journal(this.app, () => this.vaultRoot())
    const meetings = new MeetingFlow(this.app, t, store, () => this.config, journal)
    const cells = new Cells(
      this.app,
      t,
      store,
      () => this.config,
      () => this.vaultRoot(),
    )

    this.addSettingTab(new CairnSettingTab(this.app, this, t))

    // Creation, refusal included.
    this.addCommand({
      id: 'new',
      name: t('cairn.new'),
      callback: () => startCreation(this.app, t, store, () => this.config.projectLimit),
    })
    this.addRibbonIcon('plus-square', t('cairn.new'), () =>
      startCreation(this.app, t, store, () => this.config.projectLimit),
    )

    // The meeting loop.
    this.addCommand({
      id: 'record',
      name: t('cairn.record'),
      callback: () => meetings.record(),
    })
    this.addCommand({
      id: 'transcribe',
      name: t('cairn.transcribe'),
      callback: () => meetings.transcribe(),
    })
    this.addCommand({
      id: 'extract',
      name: t('cairn.extract'),
      callback: () => meetings.extract(),
    })
    this.addRibbonIcon('mic', t('cairn.record'), () => meetings.record())

    // Cells.
    this.registerMarkdownCodeBlockProcessor(
      'hub',
      new HubBlocks(this.app, t, store).processor(),
    )
    for (const language of CLAIMED_LANGUAGES) {
      this.registerMarkdownCodeBlockProcessor(language, cells.processor(language))
    }
    this.addCommand({
      id: 'command',
      name: t('cairn.command'),
      callback: () => this.#askCommand(),
    })

    // Capture: never refused, sorted at the review.
    this.addCommand({
      id: 'capture',
      name: t('cairn.capture'),
      callback: () => new CaptureModal(this.app, t, store).open(),
    })
    this.registerObsidianProtocolHandler('cairn-capture', (params) => {
      void capture(store, t, params.text ?? '')
    })

    // The review: where the limits that cannot refuse are settled.
    this.registerView(
      REVIEW_VIEW,
      (leaf) =>
        new ReviewView(leaf, {
          t,
          store,
          projectLimit: () => this.config.projectLimit,
          dormantThreshold: 30,
          finish: async () => {
            this.config.lastReview = new Date().toISOString().slice(0, 10)
            await this.saveSettings()
          },
        }),
    )
    this.addCommand({
      id: 'review',
      name: t('cairn.review'),
      callback: () => this.#openReview(),
    })
    this.addRibbonIcon('list-checks', t('cairn.review'), () => this.#openReview())

    // Views of Bases: the base picks the notes, Cairn reads them.
    this.registerBasesView(INDICATORS_VIEW, {
      name: t('cairn.view.indicators'),
      icon: 'gauge',
      factory: (controller, el) => new IndicatorsView(controller, el, t, store),
    })
    this.registerBasesView(DECISIONS_VIEW, {
      name: t('cairn.view.decisions'),
      icon: 'scale',
      factory: (controller, el) => new DecisionsView(controller, el, t, store),
    })
    this.registerBasesView(GANTT_VIEW, {
      name: t('gantt.gantt'),
      icon: 'calendar-range',
      factory: (controller, el) => new GanttView(controller, el, t, store),
      options: () => [
        {
          type: 'slider',
          key: 'semaines',
          displayName: t('cairn.view.weeks'),
          default: 8,
          min: 2,
          max: 52,
          step: 1,
        },
        {
          type: 'toggle',
          key: 'clos',
          displayName: t('gantt.closedProjects'),
          default: false,
        },
      ],
    })

    // Signals: where a refusal Obsidian cannot enforce becomes visible.
    this.#status = this.addStatusBarItem()
    this.#status.addClass('mod-clickable')
    this.#status.setAttr('aria-label', t('cairn.status.tooltip'))
    this.#status.addEventListener('click', () => void this.#showSummary())
    this.addCommand({
      id: 'summary',
      name: t('cairn.summary'),
      callback: () => this.#showSummary(),
    })

    // Housekeeping, and the log that makes its moves reversible.
    this.registerView(
      HOUSEKEEPING_VIEW,
      (leaf) => new HousekeepingView(leaf, { t, store, journal }),
    )
    this.addCommand({
      id: 'housekeeping',
      name: t('cairn.housekeeping'),
      callback: () => this.#openView(HOUSEKEEPING_VIEW),
    })
    this.addCommand({
      id: 'journal',
      name: t('cairn.journal'),
      callback: async () =>
        new JournalModal(this.app, t, await journal.entries(), () =>
          journal.undoLast(t),
        ).open(),
    })
    this.addCommand({
      id: 'undo',
      name: t('cairn.undo.command'),
      callback: () => journal.undoLast(t),
    })

    // Search by meaning.
    const semantic = new Semantic(
      store,
      () => this.vaultRoot(),
      () => this.config.semanticModel,
    )
    this.addCommand({
      id: 'semantic',
      name: t('cairn.semantic'),
      callback: () => new MeaningSearch(this.app, t, semantic).open(),
    })
    this.addCommand({
      id: 'semantic-index',
      name: t('cairn.semantic.index'),
      callback: async () => {
        const notice = new Notice('…', 0)
        try {
          const n = await semantic.refresh(await store.all(), (done, total) =>
            notice.setMessage(t('semantic.inProgress', { faits: done, total })),
          )
          notice.hide()
          new Notice(t('cairn.semantic.indexed', { n }))
        } catch (e) {
          notice.hide()
          new Notice(messageOf(e, t), 8000)
        }
      },
    })
    this.addCommand({
      id: 'semantic-near',
      name: t('cairn.semantic.near'),
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile()
        if (!file) return false
        if (!checking) void this.#near(semantic, file.path)
        return true
      },
    })

    // Export to Word: the open note, a folder, or a selection.
    const exportFiles = (files: TFile[], selection: string) =>
      new ExportModal(this.app, t, store, files, selection, () => this.vaultRoot()).open()
    this.addCommand({
      id: 'export',
      name: t('cairn.export'),
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile()
        if (!file) return false
        if (!checking) exportFiles([file], file.basename)
        return true
      },
    })
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file) => {
        const files =
          file instanceof TFolder
            ? this.app.vault
                .getMarkdownFiles()
                .filter((f) => f.path.startsWith(`${file.path}/`))
            : file instanceof TFile && file.extension === 'md'
              ? [file]
              : []
        if (!files.length) return
        menu.addItem((item) =>
          item
            .setTitle(t('cairn.export.menu'))
            .setIcon('file-text')
            .onClick(() => exportFiles(files, file.name)),
        )
      }),
    )
    this.registerEvent(
      this.app.workspace.on('files-menu', (menu, selected) => {
        const files = selected.filter(
          (f): f is TFile => f instanceof TFile && f.extension === 'md',
        )
        if (!files.length) return
        menu.addItem((item) =>
          item
            .setTitle(t('cairn.export.menu'))
            .setIcon('file-text')
            .onClick(() => exportFiles(files, t('export.count', { n: files.length }))),
        )
      }),
    )

    this.addCommand({
      id: 'demo-add',
      name: t('cairn.demo.add'),
      callback: () => addDemo(this.app, t),
    })
    this.addCommand({
      id: 'demo-remove',
      name: t('cairn.demo.remove'),
      callback: () => removeDemo(this.app, t),
    })

    this.addCommand({
      id: 'welcome',
      name: t('cairn.welcome'),
      callback: () => this.#welcome(),
    })

    const refresh = debounce(() => void this.#refreshStatus(), 1500)
    this.app.workspace.onLayoutReady(() => {
      void this.#refreshStatus()
      if (!this.config.welcomed) {
        void this.#welcome().then(async () => {
          this.config.welcomed = true
          await this.saveSettings()
        })
      }
      this.registerEvent(this.app.metadataCache.on('changed', refresh))
      this.registerEvent(this.app.vault.on('delete', refresh))
      this.registerEvent(this.app.vault.on('rename', refresh))
    })
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.config)
    void this.#refreshStatus()
  }

  vaultRoot(): string {
    const adapter = this.app.vault.adapter
    return adapter instanceof FileSystemAdapter ? adapter.getBasePath() : ''
  }

  async #lines() {
    return summaryLines(await this.#store.all(), this.config.projectLimit, this.#t, {
      last: this.config.lastReview,
      cadence: this.config.reviewCadence,
    })
  }

  async #refreshStatus(): Promise<void> {
    const alerts = (await this.#lines()).filter((l) => l.alert).length
    this.#status.setText(alerts ? `Cairn ⚠ ${alerts}` : 'Cairn')
  }

  async #welcome(): Promise<void> {
    const list = await checks(machineProbe(this.app), this.config)
    new WelcomeModal(this.app, this.#t, list).open()
  }

  async #openReview(): Promise<void> {
    await this.#openView(REVIEW_VIEW)
  }

  /** Reuses the view when it is already open, rather than stacking a second one. */
  async #openView(type: string): Promise<void> {
    const open = this.app.workspace.getLeavesOfType(type)[0]
    const leaf = open ?? this.app.workspace.getLeaf(true)
    if (!open) await leaf.setViewState({ type, active: true })
    await this.app.workspace.revealLeaf(leaf)
  }

  async #near(semantic: Semantic, id: string): Promise<void> {
    const t = this.#t
    try {
      const hits = await semantic.near(id)
      if (hits === null) {
        new Notice(t('cairn.semantic.notIndexed'), 8000)
        return
      }
      const modal = new Modal(this.app)
      modal.setTitle(t('cairn.semantic.near'))
      if (!hits.length) modal.contentEl.createEl('p', { text: t('hub.noResult') })
      const ul = modal.contentEl.createEl('ul')
      for (const h of hits) {
        const a = ul
          .createEl('li')
          .createEl('a', { text: h.id.replace(/\.md$/, ''), cls: 'internal-link' })
        a.addEventListener('click', () => {
          const file = this.app.vault.getAbstractFileByPath(h.id)
          if (file instanceof TFile) void this.app.workspace.getLeaf(false).openFile(file)
          modal.close()
        })
      }
      modal.open()
    } catch (e) {
      new Notice(messageOf(e, t), 8000)
    }
  }

  async #showSummary(): Promise<void> {
    new SummaryModal(this.app, this.#t, await this.#lines()).open()
  }

  /** `open <fichier>`, `code <dossier>` from the palette, with the same allow-list as the cells. */
  #askCommand(): void {
    const t = this.#t
    const modal = new Modal(this.app)
    modal.setTitle(t('cairn.command'))
    let line = ''
    const go = async () => {
      modal.close()
      try {
        const lines = parseCommands(line)
        const refused = firstRefused(lines, this.config.commands)
        if (refused)
          throw new Error(
            t('cairn.command.refused', {
              cmd: refused,
              liste: this.config.commands.join(', '),
            }),
          )
        const printed = await runCommandLines(lines, this.vaultRoot())
        if (printed.trim()) new Notice(printed, 8000)
      } catch (e) {
        new Notice(messageOf(e, t), 8000)
      }
    }
    new Setting(modal.contentEl).addText((x) => {
      x.setPlaceholder(t('cairn.command.placeholder')).onChange((v) => {
        line = v
      })
      x.inputEl.style.width = '100%'
      x.inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') void go()
      })
      window.setTimeout(() => x.inputEl.focus(), 0)
    })
    modal.open()
  }
}

function debounce(fn: () => void, ms: number): () => void {
  let timer = 0
  return () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(fn, ms)
  }
}
