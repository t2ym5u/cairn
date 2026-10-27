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
  line: number
  fait: boolean
  /** The text after the checkbox, for a title attribute. */
  textOf: string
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
  let fence: string | null = null

  markdown.split('\n').forEach((line, i) => {
    const f = line.match(CODE_FENCE)
    if (f) {
      if (fence === null) fence = f[1][0]
      else if (f[1][0] === fence) fence = null
      return
    }
    if (fence !== null) return

    const m = line.match(TASK)
    if (m) {
      out.push({
        line: i,
        fait: m[2].toLowerCase() === 'x',
        textOf: line.slice(m[0].length).trim(),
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
export function toggleTask(markdown: string, line: number): string {
  const lines = markdown.split('\n')
  const target = lines[line]
  if (target === undefined) return markdown

  const m = target.match(TASK)
  if (!m) return markdown

  lines[line] = target.replace(
    TASK,
    (_t, before: string, state: string, apres: string) =>
      `${before}${state === ' ' ? 'x' : ' '}${apres}`,
  )
  return lines.join('\n')
}

/** Done over total, or `null` when the note holds no task at all. */
export function taskProgress(markdown: string): { faites: number; total: number } | null {
  const taches = listTasks(markdown)
  if (!taches.length) return null
  return { faites: taches.filter((t) => t.fait).length, total: taches.length }
}
