/**
 * ` ```hub ` blocks (ADR-0006): a query written in a note, its answer drawn
 * in place — in the same format as the application, so a note's blocks work
 * in both.
 *
 * The block is parsed by the application's `parseBlock` (same keys, same
 * messages for a typo), answered by `query.ts`, and drawn with the same eight
 * views. Bases covers tables over the vault; a block stays useful for what a
 * base cannot do from inside a note: a count in a sentence, the board or the
 * Gantt of the subject the note is about.
 */
import { type App, TFile } from 'obsidian'
import {
  COLUMN_ORDER,
  colonnes,
  type Entity,
  FIELD_TO_CODE,
  type Group,
  grid,
  type HubBlock,
  isAggregate,
  parseBlock,
  type QueryField,
  readField,
  timeline,
  type Translator,
} from './core'
import { aggregate, search } from './query'
import type { EntityStore } from './store'
import { type Linker, renderGantt } from './views'

/** An in-note Gantt is read, not driven: a fixed fourteen weeks, like the application. */
const BLOCK_WEEKS = 14

export class HubBlocks {
  #app: App
  #t: Translator
  #store: EntityStore

  constructor(app: App, t: Translator, store: EntityStore) {
    this.#app = app
    this.#t = t
    this.#store = store
  }

  processor() {
    return async (source: string, el: HTMLElement) => {
      const box = el.createDiv({ cls: 'cairn-hub' })
      let block: HubBlock
      try {
        block = parseBlock(source)
      } catch (e) {
        box.createEl('p', {
          text: e instanceof Error ? e.message : String(e),
          cls: 'cairn-alert',
        })
        return
      }
      if (block.title) box.createDiv({ cls: 'cairn-hub-title', text: block.title })
      try {
        const entities = await this.#store.all()
        const body = box.createDiv({ cls: 'cairn-hub-body' })
        if (isAggregate(block.criterion)) {
          this.#groups(body, block, aggregate(entities, block.criterion))
        } else {
          this.#entities(body, block, search(entities, block.criterion))
        }
      } catch (e) {
        box.createEl('p', {
          text: e instanceof Error ? e.message : String(e),
          cls: 'cairn-alert',
        })
      }
    }
  }

  #link: Linker = (parent, text, id) => {
    const a = parent.createEl('a', {
      text,
      cls: 'internal-link',
      attr: { 'data-href': id },
    })
    a.addEventListener('click', (e) => {
      e.preventDefault()
      const file = this.#app.vault.getAbstractFileByPath(id)
      if (file instanceof TFile)
        void this.#app.workspace.getLeaf(e.metaKey).openFile(file)
    })
  }

  #empty(parent: HTMLElement): void {
    parent.createEl('p', { text: this.#t('hub.noResult'), cls: 'cairn-muted' })
  }

  #groups(body: HTMLElement, block: HubBlock, groups: Group[]): void {
    const t = this.#t
    if (block.view === 'compteur') {
      body.createDiv({
        cls: 'cairn-hub-count',
        text: String(groups.reduce((s, g) => s + g.value, 0)),
      })
      return
    }
    if (!groups.length) {
      this.#empty(body)
      return
    }
    // Scaled to the largest: the bars compare, they do not measure.
    const max = Math.max(...groups.map((g) => g.value), 0)
    for (const g of groups) {
      const row = body.createDiv({ cls: 'cairn-hub-bar' })
      row.createSpan({ text: g.key ?? t('hub.notSet'), cls: 'cairn-muted' })
      const track = row.createDiv({ cls: 'cairn-meter' })
      track.createDiv({
        cls: 'cairn-meter-level',
      }).style.width = `${max ? (g.value / max) * 100 : 0}%`
      row.createSpan({
        text: String(Math.round(g.value * 100) / 100),
        cls: 'cairn-muted',
      })
    }
  }

  #entities(body: HTMLElement, block: HubBlock, entities: Entity[]): void {
    const t = this.#t
    switch (block.view) {
      case 'compteur':
        body.createDiv({ cls: 'cairn-hub-count', text: String(entities.length) })
        return
      case 'gantt':
        if (!entities.length) {
          this.#empty(body)
          return
        }
        renderGantt(body, entities, t, this.#link, { weeks: BLOCK_WEEKS, whole: false })
        return
      case 'liste': {
        if (!entities.length) {
          this.#empty(body)
          return
        }
        const ul = body.createEl('ul')
        for (const e of entities) this.#link(ul.createEl('li'), e.title, e.id)
        return
      }
      case 'kanban': {
        if (!entities.length) {
          this.#empty(body)
          return
        }
        const field = block.colonnesPar ?? 'statut'
        const board = body.createDiv({ cls: 'cairn-hub-kanban' })
        for (const c of colonnes(
          entities,
          FIELD_TO_CODE[field],
          COLUMN_ORDER[field] ?? [],
        )) {
          const col = board.createDiv({ cls: 'cairn-hub-column' })
          const head = col.createDiv({ cls: 'cairn-hub-column-head' })
          head.createSpan({ text: c.value || t('hub.noValue') })
          head.createSpan({ text: String(c.entities.length), cls: 'cairn-muted' })
          for (const e of c.entities)
            this.#link(col.createDiv({ cls: 'cairn-hub-card' }), e.title, e.id)
        }
        return
      }
      case 'calendrier': {
        const cal = body.createDiv({ cls: 'cairn-hub-calendar' })
        for (let i = 0; i < 7; i++)
          cal.createDiv({ cls: 'cairn-hub-weekday', text: t(`day.${i}`) })
        for (const d of grid(entities, new Date())) {
          const cell = cal.createDiv({
            cls: d.outsideMonth ? 'cairn-hub-day is-outside' : 'cairn-hub-day',
          })
          cell.createDiv({
            cls: 'cairn-muted',
            text: String(Number(d.date.slice(8, 10))),
          })
          for (const e of d.entities) this.#link(cell.createDiv(), e.title, e.id)
        }
        return
      }
      case 'chronologie': {
        const moments = timeline(entities)
        if (!moments.length) {
          this.#empty(body)
          return
        }
        for (const m of moments) {
          const month = new Date(`${m.monthOf}-01T12:00:00`).toLocaleDateString(
            t('cairn.dateLocale'),
            { month: 'long', year: 'numeric' },
          )
          body.createEl('h5', { text: month })
          const ul = body.createEl('ul', { cls: 'cairn-hub-timeline' })
          for (const e of m.entities) this.#link(ul.createEl('li'), e.title, e.id)
        }
        return
      }
      default: {
        if (!entities.length) {
          this.#empty(body)
          return
        }
        const table = body.createEl('table')
        const head = table.createEl('thead').createEl('tr')
        for (const c of block.columns) head.createEl('th', { text: c })
        const tbody = table.createEl('tbody')
        for (const e of entities) {
          const tr = tbody.createEl('tr')
          block.columns.forEach((c, i) => {
            const td = tr.createEl('td')
            // The first column carries the link, as a table of notes should.
            if (i === 0) this.#link(td, cell(e, c), e.id)
            else td.setText(cell(e, c))
          })
        }
      }
    }
  }
}

/** A cell read through the query vocabulary: `titre`, `statut` — not the entity's own names. */
function cell(e: Entity, field: QueryField): string {
  const v = readField(e, field)
  return v === undefined || v === null || v === '' ? '—' : String(v)
}
