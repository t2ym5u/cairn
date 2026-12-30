/**
 * The review: the moment where scatter is looked at — the application's
 * `review()`, step by step, in a view of its own.
 *
 * Same rules as there: one step at a time, a count that falls, every item
 * settled in place with the answers its question allows. Without the hard
 * refusal (ADR-0018), the review is what is left to make the limits mean
 * something: a subject opened past the limit lands here, least recently
 * touched first, with « pause » one click away.
 */
import { ItemView, TFile, type WorkspaceLeaf } from 'obsidian'
import {
  type Entity,
  isProject,
  type ReviewStep,
  review,
  type Translator,
  toSettle,
} from './core'
import type { EntityStore } from './store'

export const REVIEW_VIEW = 'cairn-review'

/** What settling one item changes on it — the vocabulary of each question. */
export type Patch = Record<string, unknown>

const isoDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function inDays(n: number, from = new Date()): string {
  const d = new Date(from)
  d.setDate(d.getDate() + n)
  return isoDay(d)
}

/** The buttons a step offers, as label key and patch. Pure, so it is tested. */
export function answers(
  step: ReviewStep,
  now = new Date(),
): { label: string; patch: Patch }[] {
  switch (step) {
    case 'inbox':
      return [
        {
          label: 'review.toAction',
          patch: { type: 'action', status: 'a-faire', tags: [] },
        },
        { label: 'review.keepAsNote', patch: { tags: [] } },
      ]
    case 'sansEcheance':
      return [
        { label: 'review.today', patch: { due: isoDay(now) } },
        { label: 'review.thisWeek', patch: { due: inDays(7, now) } },
        { label: 'review.drop', patch: { status: 'annule' } },
      ]
    case 'attente':
      return [
        { label: 'review.takeBack', patch: { status: 'a-faire' } },
        { label: 'review.settled', patch: { status: 'fait' } },
      ]
    case 'dormants':
      return [
        { label: 'review.pause', patch: { status: 'en-pause' } },
        { label: 'review.close', patch: { status: 'termine' } },
        { label: 'review.backOnIt', patch: { modified: now.toISOString().slice(0, 10) } },
      ]
    case 'tropDeProjets':
      return [
        { label: 'review.pause', patch: { status: 'en-pause' } },
        { label: 'review.close', patch: { status: 'termine' } },
      ]
    default:
      return []
  }
}

/** Steps where an item can be attached to a subject. */
const ATTACHABLE: ReviewStep[] = ['inbox', 'orphans']

export interface ReviewHost {
  t: Translator
  store: EntityStore
  projectLimit: () => number
  dormantThreshold: number
  finish: () => Promise<void>
}

export class ReviewView extends ItemView {
  #host: ReviewHost
  #step = 0

  constructor(leaf: WorkspaceLeaf, host: ReviewHost) {
    super(leaf)
    this.#host = host
  }

  getViewType(): string {
    return REVIEW_VIEW
  }

  getDisplayText(): string {
    return this.#host.t('review.title')
  }

  getIcon(): string {
    return 'list-checks'
  }

  async onOpen(): Promise<void> {
    await this.render()
  }

  async render(): Promise<void> {
    const { t, store } = this.#host
    const entities = await store.all()
    const groups = review(entities, {
      dormantThreshold: this.#host.dormantThreshold,
      projectLimit: this.#host.projectLimit(),
    })
    const root = this.contentEl
    root.empty()
    root.addClass('cairn-view', 'cairn-review')
    root.createEl('h2', { text: t('review.title') })
    root.createEl('p', { text: t('review.intro'), cls: 'cairn-muted' })

    if (!groups.length) {
      root.createEl('p', { text: t('review.nothingToSettle') })
      root.createEl('p', { text: t('review.nothingToSettleHint'), cls: 'cairn-muted' })
      root
        .createEl('button', { text: t('review.finish'), cls: 'mod-cta' })
        .addEventListener('click', async () => {
          await this.#host.finish()
          this.leaf.detach()
        })
      return
    }

    this.#step = Math.min(this.#step, groups.length - 1)
    const group = groups[this.#step]
    const head = root.createDiv({ cls: 'cairn-review-head' })
    head.createSpan({
      text: t('review.progress', { n: this.#step + 1, total: groups.length }),
    })
    head.createSpan({
      text: t('review.leftToSettle', { n: toSettle(groups) }),
      cls: 'cairn-muted',
    })

    root.createEl('h3', { text: t(`review.etape.${group.step}`) })
    root.createEl('p', { text: t(`review.aide.${group.step}`), cls: 'cairn-muted' })

    const projects = entities
      .filter(isProject)
      .filter((p) => p.status === 'actif')
      .sort((a, b) => a.title.localeCompare(b.title, 'fr'))

    const list = root.createEl('ul', { cls: 'cairn-review-list' })
    for (const e of group.entities) this.#item(list, e, group.step, projects)

    const nav = root.createDiv({ cls: 'cairn-review-nav' })
    if (this.#step > 0) {
      nav
        .createEl('button', { text: t('review.previous') })
        .addEventListener('click', () => {
          this.#step--
          void this.render()
        })
    }
    if (this.#step < groups.length - 1) {
      nav.createEl('button', { text: t('review.next') }).addEventListener('click', () => {
        this.#step++
        void this.render()
      })
    }
  }

  #item(list: HTMLElement, e: Entity, step: ReviewStep, projects: Entity[]): void {
    const { t, store } = this.#host
    const li = list.createEl('li')
    const title = li.createEl('a', {
      text: e.title,
      cls: 'internal-link',
      attr: { title: e.id },
    })
    title.addEventListener('click', (ev) => {
      ev.preventDefault()
      const file = store.fileOf(e.id)
      if (file) void this.app.workspace.getLeaf(true).openFile(file)
    })

    const row = li.createDiv({ cls: 'cairn-review-answers' })
    const settle = async (patch: Patch) => {
      const file = store.fileOf(e.id)
      if (!(file instanceof TFile)) return
      await store.update(file, (current) => ({ ...current, ...patch }) as Entity)
      await this.render()
    }

    for (const a of answers(step)) {
      row
        .createEl('button', { text: t(a.label) })
        .addEventListener('click', () => void settle(a.patch))
    }
    if (step === 'sansEcheance') {
      const date = row.createEl('input', { type: 'date' })
      date.addEventListener('change', () => {
        if (date.value) void settle({ due: date.value })
      })
    }
    if (ATTACHABLE.includes(step) && projects.length) {
      const select = row.createEl('select', { cls: 'dropdown' })
      select.createEl('option', { text: t('review.attachTo'), value: '' })
      for (const p of projects) select.createEl('option', { text: p.title, value: p.id })
      select.addEventListener('change', () => {
        if (select.value) void settle({ project: select.value })
      })
    }
  }
}
