/**
 * Parsing of `whisper-cli` output.
 *
 * Each segment is printed on stdout as
 * `[00:00:01.200 --> 00:00:04.900]   text`. We parse the stream rather than an
 * output file: that is what allows following progress while the transcription
 * is still running.
 */
import type { Segment } from '../../../ports'

const LIGNE =
  /^\[(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})\.(\d{3})\]\s*(.*)$/

const secondes = (h: string, m: string, s: string, ms: string): number =>
  Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000

/** Parses one line. Returns `null` when it is not a segment (banner, log). */
export function analyserLigne(row: string): Segment | null {
  const m = row.trim().match(LIGNE)
  if (!m) return null
  const text = m[9].trim()
  if (!text) return null
  return {
    start: secondes(m[1], m[2], m[3], m[4]),
    end: secondes(m[5], m[6], m[7], m[8]),
    text,
  }
}

/** Parses a whole output, ignoring everything that is not a segment. */
export const analyserSortie = (output: string): Segment[] =>
  output
    .split(/\r?\n/)
    .map(analyserLigne)
    .filter((s): s is Segment => s !== null)

/** Renders the segments as timestamped Markdown, ready to drop into a note. */
export function versMarkdown(segments: Segment[]): string {
  const mmss = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  return segments.map((s) => `**[${mmss(s.start)}]** ${s.text}`).join('\n\n')
}
