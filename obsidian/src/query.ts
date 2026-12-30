/**
 * `Criterion`, answered in memory (ADR-0006).
 *
 * The application answers a criterion in SQLite (`adapters/tauri/sql.ts`).
 * The plugin has no index of its own — Obsidian already keeps the notes in
 * memory — so the same criterion is evaluated here, rule for rule:
 *
 * - filters combine with AND; a tag list asks for **every** tag;
 * - `sans:` leaves the templates folder out and applies `lacks()` — a meeting
 *   with subjects in `projets` is not « without a subject »;
 * - `depuis` / `jusqu` compare the field as text, as SQL does on ISO dates;
 *   an empty field matches neither;
 * - free text follows the search grammar — words matched by prefix and all
 *   required, `"exact phrase"`, `-exclusion` — accents and case ignored, like
 *   FTS5 with `remove_diacritics`;
 * - default order: relevance when there is text, most recently modified
 *   otherwise; at most 1 000 results, 100 by default.
 *
 * At a personal vault's scale a scan is milliseconds; an index would only be
 * a second copy of what Obsidian holds.
 */
import {
  type AggregateCriterion,
  type Criterion,
  type Entity,
  type Group,
  lacks,
  type QueryField,
  readField,
  TEMPLATES_FOLDER,
} from './core'

const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const words = (s: string): string[] => fold(s).match(/[\p{L}\p{N}]+/gu) ?? []

interface TextQuery {
  terms: string[]
  phrases: string[]
  without: string[]
}

/** Same tokens as `toFts`: quoted phrases first, then words, `-` excludes. */
export function parseText(text: string): TextQuery {
  const q: TextQuery = { terms: [], phrases: [], without: [] }
  for (const token of text.match(/-?"[^"]*"|\S+/g) ?? []) {
    const excluded = token.startsWith('-')
    const bare = excluded ? token.slice(1) : token
    if (!bare) continue
    const value = bare.startsWith('"') ? bare.replace(/^"|"$/g, '').trim() : bare
    if (!value) continue
    if (excluded) q.without.push(fold(value))
    else if (bare.startsWith('"')) q.phrases.push(words(value).join(' '))
    else q.terms.push(...words(value))
  }
  return q
}

/** Relevance of one entity, or `null` when it does not match. */
export function textScore(e: Entity, q: TextQuery): number | null {
  // FTS5 refuses a purely negative query; with nothing positive, nothing matches.
  if (!q.terms.length && !q.phrases.length) return null
  const docWords = words([e.title, e.content, e.tags.join(' ')].join(' '))
  const doc = ` ${docWords.join(' ')} `
  for (const w of q.without) {
    if (doc.includes(` ${words(w).join(' ')} `)) return null
  }
  let score = 0
  for (const term of q.terms) {
    const hits = docWords.filter((w) => w.startsWith(term)).length
    if (!hits) return null
    score += hits
  }
  for (const phrase of q.phrases) {
    if (!doc.includes(` ${phrase} `)) return null
    score += 2
  }
  // A match in the title weighs more, as bm25 favours the short column.
  const title = words(e.title)
  score += q.terms.filter((t) => title.some((w) => w.startsWith(t))).length * 3
  return score
}

const text = (v: unknown): string | null =>
  v === undefined || v === null || v === '' ? null : String(v)

export function matches(e: Entity, c: Criterion): boolean {
  if (c.types?.length && !c.types.includes(e.type)) return false
  if (c.project && text(readField(e, 'projet')) !== c.project) return false
  if (c.context && text(readField(e, 'contexte')) !== c.context) return false
  if (c.statuts?.length && !c.statuts.includes(String(readField(e, 'statut') ?? ''))) {
    return false
  }
  for (const tag of c.tags ?? []) if (!e.tags.includes(tag)) return false
  if (c.sans?.length) {
    if (e.id.startsWith(`${TEMPLATES_FOLDER}/`)) return false
    for (const f of c.sans) if (!lacks(e, f)) return false
  }
  const within = (
    bound: { field: QueryField; value: string } | undefined,
    keep: (v: string) => boolean,
  ) => {
    if (!bound) return true
    const v = text(readField(e, bound.field))
    return v !== null && keep(v)
  }
  if (!within(c.depuis, (v) => v >= (c.depuis?.value ?? ''))) return false
  if (!within(c.jusqu, (v) => v <= (c.jusqu?.value ?? ''))) return false
  return true
}

/** SQLite's order: NULL first ascending, last descending. */
function compare(a: unknown, b: unknown): number {
  const x = text(a)
  const y = text(b)
  if (x === y) return 0
  if (x === null) return -1
  if (y === null) return 1
  const nx = Number(x)
  const ny = Number(y)
  return Number.isFinite(nx) && Number.isFinite(ny) ? nx - ny : x < y ? -1 : 1
}

const limitOf = (c: Criterion): number => Math.min(c.limite ?? 100, 1000)

export function search(entities: Entity[], c: Criterion): Entity[] {
  const q = c.text?.trim() ? parseText(c.text) : null
  const scored: { e: Entity; score: number }[] = []
  for (const e of entities) {
    if (!matches(e, c)) continue
    const score = q ? textScore(e, q) : 1
    if (score !== null) scored.push({ e, score })
  }
  scored.sort((a, b) => {
    if (c.sort?.length) {
      for (const s of c.sort) {
        const d = compare(readField(a.e, s.field), readField(b.e, s.field))
        if (d) return s.sens === 'asc' ? d : -d
      }
      return 0
    }
    return q ? b.score - a.score : compare(b.e.modified, a.e.modified)
  })
  return scored.slice(0, limitOf(c)).map((s) => s.e)
}

export function aggregate(entities: Entity[], c: AggregateCriterion): Group[] {
  const agregat = c.agregat ?? 'compte'
  if (agregat !== 'compte' && !c.sur) {
    throw new Error(`L'agrégat « ${agregat} » exige « sur ».`)
  }
  const rows = search(entities, { ...c, limite: 1000, sort: undefined })
  const buckets = new Map<string | null, number[]>()
  for (const e of rows) {
    const key = text(readField(e, c.grouperPar))
    const raw = c.sur ? Number(readField(e, c.sur)) : 1
    const values = buckets.get(key) ?? []
    // SUM, AVG, MIN and MAX ignore what is not a number, as SQL ignores NULL.
    if (agregat === 'compte' || Number.isFinite(raw)) values.push(raw)
    buckets.set(key, values)
  }
  const reduce = (v: number[]): number => {
    switch (agregat) {
      case 'somme':
        return v.reduce((s, x) => s + x, 0)
      case 'moyenne':
        return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0
      case 'min':
        return v.length ? Math.min(...v) : 0
      case 'max':
        return v.length ? Math.max(...v) : 0
      default:
        return v.length
    }
  }
  return [...buckets]
    .map(([key, v]) => ({ key, value: reduce(v) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limitOf(c))
}
