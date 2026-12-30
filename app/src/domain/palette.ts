/**
 * « Aller à » : find a note by typing three letters.
 *
 * The sidebar filters and the search view reads; neither answers the question
 * one asks twenty times a day — *where is that note?* This ranks the vault
 * against what is being typed, and it is a pure function so the ordering can
 * be argued about in a test rather than on screen.
 *
 * Matching is a **subsequence**, not a substring: `fmex` finds
 * `formatting-examples`. That is what makes the thing usable without
 * finishing one's words, and it is why the score matters — a subsequence
 * matches far too much, so the order is the whole feature.
 */
import type { Chunk } from './search'
import type { Entity } from './types'

export interface PaletteHit {
  entity: Entity
  score: number
  /** Which field matched. The title is tried first; the path is the fallback. */
  on: 'title' | 'path'
  /** That field, cut into matched and unmatched runs — as `cutExcerpt` does. */
  chunks: Chunk[]
}

/**
 * Folds a string to compare it: accents off, case off, one character in, one
 * out.
 *
 * The length has to be preserved, which is why this takes the first character
 * of the decomposition rather than stripping the combining marks: `é` becomes
 * `e` and stays one position, so a matched index still points at the right
 * letter of the original.
 */
const fold = (s: string): string[] =>
  [...s].map((c) => c.normalize('NFD')[0].toLowerCase())

/** Characters after which a letter starts a word. */
const BOUNDARY = new Set(['/', '-', '_', ' ', '.', ',', "'", '’'])

/**
 * Rates a match, the positions being those the greedy walk settled on.
 *
 * What is rewarded is what makes a match *look* right: letters that start a
 * word, letters that follow one another, and a match that does not stretch
 * across the whole string to find its last letter.
 */
function scoreOf(hay: string[], positions: number[]): number {
  let score = 0
  for (const [k, p] of positions.entries()) {
    if (p === 0) score += 20
    else if (BOUNDARY.has(hay[p - 1])) score += 12
    if (k > 0 && positions[k - 1] === p - 1) score += 15
  }
  const span = positions[positions.length - 1] - positions[0] + 1
  // Letters skipped between the first match and the last.
  score -= Math.min(30, span - positions.length)
  // On an equal match, the shorter title is the better answer.
  score -= Math.min(20, Math.floor(hay.length / 8))
  return score
}

/** Leftmost greedy subsequence. `null` when a letter is missing. */
function leftmost(hay: string[], needle: string[]): number[] | null {
  const positions: number[] = []
  let i = 0
  for (const c of needle) {
    while (i < hay.length && hay[i] !== c) i++
    if (i >= hay.length) return null
    positions.push(i)
    i++
  }
  return positions
}

/** The same subsequence, each letter pushed as late as it can go. */
function rightmost(hay: string[], needle: string[]): number[] {
  const positions: number[] = new Array(needle.length)
  let limit = hay.length
  for (let k = needle.length - 1; k >= 0; k--) {
    let i = limit - 1
    while (i >= 0 && hay[i] !== needle[k]) i--
    positions[k] = i
    limit = i
  }
  return positions
}

/**
 * The best of the two greedy walks.
 *
 * Leftmost alone is not good enough, and the case that proves it is the
 * ordinary one: `ors` against « Refonte ORS » takes the `o` of *Refonte* and
 * ends up scattered, while the answer everyone expects — the three letters of
 * *ORS*, consecutive and starting a word — is what the rightmost walk finds.
 * Neither wins every time, so both are scored and the better one is kept.
 *
 * Not an exhaustive search: that would be a table of |needle| × |haystack| per
 * note, several million cells per keystroke on a five-thousand-note vault,
 * for an ordering no one would be able to tell apart.
 */
function subsequence(hay: string[], needle: string[]): number[] | null {
  const left = leftmost(hay, needle)
  if (!left) return null
  const right = rightmost(hay, needle)
  return scoreOf(hay, right) > scoreOf(hay, left) ? right : left
}

/** Cuts a string on the matched positions, merging neighbouring runs. */
function chunksOf(chars: string[], positions: number[]): Chunk[] {
  const marked = new Set(positions)
  const out: Chunk[] = []
  for (const [i, c] of chars.entries()) {
    const trouve = marked.has(i)
    const last = out.at(-1)
    if (last && last.trouve === trouve) last.text += c
    else out.push({ text: c, trouve })
  }
  return out
}

const whole = (text: string): Chunk[] => (text ? [{ text, trouve: false }] : [])

/**
 * The notes to offer, best first.
 *
 * An empty query answers with the most recently touched notes: opening the
 * palette and pressing Enter should land on what one was just doing.
 *
 * Spaces are dropped from the query rather than treated as separators —
 * `ors api` and `orsapi` ask the same thing, and a space one typed by habit
 * should not change the answer.
 */
export function rank(entities: Entity[], query: string, limit = 40): PaletteHit[] {
  const needle = fold(query.replace(/\s+/g, ''))

  if (!needle.length) {
    return [...entities]
      .sort((a, b) => b.modified.localeCompare(a.modified))
      .slice(0, limit)
      .map((entity) => ({
        entity,
        score: 0,
        on: 'title' as const,
        chunks: whole(entity.title),
      }))
  }

  const hits: PaletteHit[] = []
  for (const entity of entities) {
    const inTitle = subsequence(fold(entity.title), needle)
    if (inTitle) {
      hits.push({
        entity,
        // A title match beats a path match, whatever either scores: one types
        // the name of a note, and only falls back on where it is filed.
        score: 1000 + scoreOf(fold(entity.title), inTitle),
        on: 'title',
        chunks: chunksOf([...entity.title], inTitle),
      })
      continue
    }
    const inPath = subsequence(fold(entity.id), needle)
    if (inPath) {
      hits.push({
        entity,
        score: scoreOf(fold(entity.id), inPath),
        on: 'path',
        chunks: chunksOf([...entity.id], inPath),
      })
    }
  }

  return hits
    .sort(
      (a, b) => b.score - a.score || a.entity.title.localeCompare(b.entity.title, 'fr'),
    )
    .slice(0, limit)
}

/** Folder a note is filed in, `''` at the vault root. */
export const folderOf = (id: string): string => id.split('/').slice(0, -1).join('/')

/** A command as the palette offers it: its label already translated. */
export interface PaletteCommand {
  id: string
  text: string
}

/** A command, its label translated and its action bound by the host. */
export interface RunnableCommand extends PaletteCommand {
  run(): void
}

export interface CommandHit<C extends PaletteCommand = PaletteCommand> {
  command: C
  score: number
  chunks: Chunk[]
}

/**
 * The commands to offer, best first — after a `>`, as in VS Code.
 *
 * Same subsequence and same score as the notes: `rgl` finds « Réglages », and
 * a palette that ranked its two lists by two rules would be one to learn
 * twice. An empty query lists them all, in the order given.
 */
export function rankCommands<C extends PaletteCommand>(
  commands: C[],
  query: string,
): CommandHit<C>[] {
  const needle = fold(query.replace(/\s+/g, ''))
  if (!needle.length) {
    return commands.map((command) => ({ command, score: 0, chunks: whole(command.text) }))
  }
  const hits: CommandHit<C>[] = []
  for (const command of commands) {
    const at = subsequence(fold(command.text), needle)
    if (at) {
      hits.push({
        command,
        score: scoreOf(fold(command.text), at),
        chunks: chunksOf([...command.text], at),
      })
    }
  }
  return hits.sort(
    (a, b) => b.score - a.score || a.command.text.localeCompare(b.command.text, 'fr'),
  )
}
