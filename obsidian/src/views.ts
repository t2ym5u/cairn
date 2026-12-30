/**
 * Cairn's views, as views of Obsidian Bases (`registerBasesView`, ADR-0018).
 *
 * The base decides *what* — its filters pick the notes, as any other view of
 * it would. Cairn decides *how to read them*: each note becomes a typed entity
 * and goes through the same domain functions as the application, so the
 * indicators are those of `kpi.ts` and the chart that of `gantt.ts`, not a
 * second version written for Obsidian.
 *
 * A view must not keep `this.data` (Obsidian replaces it on every change), so
 * each update reads the entries afresh.
 */
import { BasesView, type QueryController, TFile } from 'obsidian'
import {
  decisionLog,
  type Entity,
  type GanttRow,
  gantt,
  kpiBoard,
  progressByProject,
  type Translator,
  windowFrom,
} from './core'
import type { EntityStore } from './store'

export const INDICATORS_VIEW = 'cairn-indicateurs'
export const GANTT_VIEW = 'cairn-gantt'
export const DECISIONS_VIEW = 'cairn-decisions'

abstract class CairnView extends BasesView {
  protected t: Translator
  protected store: EntityStore
  protected root: HTMLElement
  /** Guards against an older, slower read overwriting a newer one. */
  #generation = 0

  constructor(
    controller: QueryController,
    el: HTMLElement,
    t: Translator,
    store: EntityStore,
  ) {
    super(controller)
    this.t = t
    this.store = store
    this.root = el.createDiv({ cls: 'cairn-view' })
  }

  onDataUpdated(): void {
    const generation = ++this.#generation
    const files = this.data.data.map((e) => e.file)
    void Promise.all(files.map((f) => this.store.read(f))).then((entities) => {
      if (generation !== this.#generation) return
      this.root.empty()
      this.render(entities)
    })
  }

  protected abstract render(entities: Entity[]): void

  protected link(parent: HTMLElement, text: string, id: string): void {
    const a = parent.createEl('a', { text, cls: 'internal-link' })
    a.addEventListener('click', (e) => {
      e.preventDefault()
      const file = this.app.vault.getAbstractFileByPath(id)
      if (file instanceof TFile) void this.app.workspace.getLeaf(e.metaKey).openFile(file)
    })
  }
}

export class IndicatorsView extends CairnView {
  type = INDICATORS_VIEW

  protected render(entities: Entity[]): void {
    const t = this.t
    const k = kpiBoard(entities)
    const tiles: [string, number | null, boolean, string?][] = [
      // « À faire maintenant » first: the one tile that answers a question.
      ['dashboard.actionableActions', k.actionableActions, false],
      ['dashboard.activeProjects', k.projetsActifs, false],
      ['dashboard.openActions', k.actionsOuvertes, false],
      ['dashboard.averageAge', k.meanAgeOfOpenActions, false, t('dashboard.dayUnit')],
      ['dashboard.decisions', k.decisions, false],
      ['dashboard.noDueDate', k.actionsWithoutDue, k.actionsWithoutDue > 0],
      ['dashboard.overdue', k.overdueActions, k.overdueActions > 0],
      ['dashboard.dormantProjects', k.dormantProjects, k.dormantProjects > 0],
      ['dashboard.orphanNotes', k.orphanNotes, k.orphanNotes > 0],
    ]
    const grid = this.root.createDiv({ cls: 'cairn-tiles' })
    for (const [key, value, warning, unit] of tiles) {
      const tile = grid.createDiv({
        cls: warning ? 'cairn-tile cairn-alert' : 'cairn-tile',
      })
      tile.createDiv({
        cls: 'cairn-tile-value',
        text: value === null ? '—' : `${Math.round(value)}${unit ?? ''}`,
      })
      tile.createDiv({ cls: 'cairn-tile-label', text: t(key) })
    }

    this.root.createEl('h4', { text: t('dashboard.activeProjectProgress') })
    const progress = progressByProject(entities).filter(
      (p) => p.project.status === 'actif',
    )
    if (!progress.length) {
      this.root.createEl('p', {
        text: t('dashboard.noActiveProject'),
        cls: 'cairn-muted',
      })
      return
    }
    const list = this.root.createEl('ul', { cls: 'cairn-progress' })
    for (const p of progress) {
      const li = list.createEl('li')
      const head = li.createDiv({ cls: 'cairn-progress-head' })
      this.link(head, p.project.title, p.project.id)
      head.createSpan({
        cls: 'cairn-muted',
        text: p.ratio === null ? t('dashboard.noAction') : `${p.done}/${p.total}`,
      })
      const bar = li.createDiv({ cls: 'cairn-meter' })
      bar.createDiv({
        cls: 'cairn-meter-level',
      }).style.width = `${Math.round((p.ratio ?? 0) * 100)}%`
    }
  }
}

export class GanttView extends CairnView {
  type = GANTT_VIEW

  protected render(entities: Entity[]): void {
    renderGantt(
      this.root,
      entities,
      this.t,
      (parent, text, id) => this.link(parent, text, id),
      {
        weeks: Number(this.config.get('semaines')) || 8,
        whole: this.config.get('clos') === true,
      },
    )
  }
}

/**
 * The decision log, newest first, by month — what one looks for six months
 * later, « what did we decide about this », and what a folder of free notes
 * cannot give back. The base's filter narrows it to a subject when wanted.
 */
export class DecisionsView extends CairnView {
  type = DECISIONS_VIEW

  protected render(entities: Entity[]): void {
    const months = decisionLog(entities)
    if (!months.length) {
      this.root.createEl('p', { text: this.t('hub.noResult'), cls: 'cairn-muted' })
      return
    }
    for (const m of months) {
      const label = new Date(`${m.key}-01T12:00:00`).toLocaleDateString(
        this.t('cairn.dateLocale'),
        { month: 'long', year: 'numeric' },
      )
      this.root.createEl('h4', { text: label, cls: 'cairn-decision-month' })
      for (const d of m.decisions) {
        const item = this.root.createDiv({ cls: 'cairn-decision' })
        const head = item.createDiv({ cls: 'cairn-progress-head' })
        this.link(head, d.title, d.id)
        head.createSpan({ text: d.date ?? '', cls: 'cairn-muted' })
        if (d.choice) item.createDiv({ text: d.choice })
        if (d.context) item.createDiv({ text: d.context, cls: 'cairn-muted' })
      }
    }
  }
}

export type Linker = (parent: HTMLElement, text: string, id: string) => void

/** The chart of `gantt.ts`, drawn into `root` — for the view and for a `hub` block alike. */
export function renderGantt(
  root: HTMLElement,
  entities: Entity[],
  t: Translator,
  link: Linker,
  options: { weeks: number; whole: boolean },
): void {
  const { start, dayCount } = windowFrom(new Date(), options.weeks)
  const chart = gantt(entities, start, dayCount, { whole: options.whole })

  if (!chart.rows.length) {
    root.createEl('p', {
      text: t('gantt.empty').replace(/<[^>]+>/g, ''),
      cls: 'cairn-muted',
    })
    return
  }

  const pct = (i: number) => `${(i / dayCount) * 100}%`
  const today = Math.round((Date.now() - start.getTime()) / 86_400_000)
  const grid = root.createDiv({ cls: 'cairn-gantt' })

  for (const row of chart.rows) {
    const line = grid.createDiv({ cls: `cairn-gantt-row level-${row.level}` })
    const label = line.createDiv({ cls: 'cairn-gantt-label' })
    link(label, row.entity.title, row.entity.id)
    const track = line.createDiv({ cls: 'cairn-gantt-track' })
    if (today >= 0 && today < dayCount) {
      track.createDiv({
        cls: 'cairn-gantt-today',
        attr: { title: t('gantt.today') },
      }).style.left = pct(today)
    }
    drawBar(track, row, pct)
  }
}

function drawBar(track: HTMLElement, row: GanttRow, pct: (i: number) => string): void {
  const cls = [
    'cairn-gantt-bar',
    row.finished ? 'is-finished' : '',
    row.level ? 'is-action' : '',
  ]
  if (row.debutIndex === null) {
    // No start: the entity is a single dated point.
    const point = track.createDiv({ cls: 'cairn-gantt-point' })
    point.style.left = pct(row.finIndex)
    return
  }
  const bar = track.createDiv({ cls: cls.filter(Boolean).join(' ') })
  bar.style.left = pct(row.debutIndex)
  bar.style.width = pct(row.finIndex - row.debutIndex + 1)
  if (row.progressOf !== null) {
    bar.createDiv({
      cls: 'cairn-gantt-done',
    }).style.width = `${Math.round(row.progressOf * 100)}%`
  }
  for (const m of row.milestones) {
    const mark = track.createDiv({
      cls: m.reached ? 'cairn-gantt-milestone is-reached' : 'cairn-gantt-milestone',
    })
    mark.style.left = pct(m.index)
    mark.setAttr('title', m.title)
  }
}
