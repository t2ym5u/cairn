/**
 * Ticking a checkbox straight from the note.
 *
 * A task is a line of Markdown — `- [ ] something` — so toggling one is a
 * line edit, not a document rewrite. Addressing it **by line number** is what
 * keeps it safe: the renderer knows which source line produced the checkbox
 * it drew, and nothing else in the note moves.
 *
 * The alternative, matching the task's text, breaks the day two tasks say the
 * same thing — which in a checklist is the normal case, not the edge case.
 */

/** `- [ ] `, `* [x] `, `1. [ ] ` — the GFM shapes, indentation allowed. */
const TASK = /^(\s*(?:[-*+]|\d+[.)])\s+\[)( |x|X)(\]\s)/

export interface Task {
  /** 0-based line in the source. */
  ligne: number
  fait: boolean
  /** The text after the checkbox, for a title attribute. */
  texte: string
}

/** A fence opening or closing. A `- [ ]` inside one is code, not a task. */
const CODE_FENCE = /^\s{0,3}(`{3,}|~{3,})/

/**
 * Every task in the note, code blocks excluded.
 *
 * The renderer does its own walk, so this exists for counting and for tests —
 * and because « how many of these are done » is a question the product asks
 * all the time.
 */
export function listTasks(markdown: string): Task[] {
  const out: Task[] = []
  let cloture: string | null = null

  markdown.split('\n').forEach((ligne, i) => {
    const f = ligne.match(CODE_FENCE)
    if (f) {
      if (cloture === null) cloture = f[1][0]
      else if (f[1][0] === cloture) cloture = null
      return
    }
    if (cloture !== null) return

    const m = ligne.match(TASK)
    if (m) {
      out.push({
        ligne: i,
        fait: m[2].toLowerCase() === 'x',
        texte: ligne.slice(m[0].length).trim(),
      })
    }
  })
  return out
}

/**
 * Toggles the checkbox on one line.
 *
 * Returns the note **unchanged** when the line holds no task: a stale click —
 * the note edited elsewhere between render and click — must do nothing rather
 * than corrupt an unrelated line.
 */
export function toggleTask(markdown: string, ligne: number): string {
  const lignes = markdown.split('\n')
  const cible = lignes[ligne]
  if (cible === undefined) return markdown

  const m = cible.match(TASK)
  if (!m) return markdown

  lignes[ligne] = cible.replace(
    TASK,
    (_t, avant: string, etat: string, apres: string) =>
      `${avant}${etat === ' ' ? 'x' : ' '}${apres}`,
  )
  return lignes.join('\n')
}

/** Done over total, or `null` when the note holds no task at all. */
export function taskProgress(
  markdown: string,
): { faites: number; total: number } | null {
  const taches = listTasks(markdown)
  if (!taches.length) return null
  return { faites: taches.filter((t) => t.fait).length, total: taches.length }
}
