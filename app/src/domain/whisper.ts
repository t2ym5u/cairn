/**
 * Analyse de la sortie de `whisper-cli`.
 *
 * Chaque segment est imprimé sur stdout sous la forme
 * `[00:00:01.200 --> 00:00:04.900]   texte`. On analyse le flux plutôt qu'un
 * fichier de sortie : cela permet de suivre l'avancement pendant que la
 * transcription tourne.
 */
import type { Segment } from '../ports'

const LIGNE =
  /^\[(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})\.(\d{3})\]\s*(.*)$/

const secondes = (h: string, m: string, s: string, ms: string): number =>
  Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000

/** Analyse une ligne. Rend `null` si ce n'est pas un segment (bannière, log). */
export function analyserLigne(ligne: string): Segment | null {
  const m = ligne.trim().match(LIGNE)
  if (!m) return null
  const texte = m[9].trim()
  if (!texte) return null
  return {
    start: secondes(m[1], m[2], m[3], m[4]),
    fin: secondes(m[5], m[6], m[7], m[8]),
    texte,
  }
}

/** Analyse une sortie complète, en ignorant tout ce qui n'est pas un segment. */
export const analyserSortie = (sortie: string): Segment[] =>
  sortie
    .split(/\r?\n/)
    .map(analyserLigne)
    .filter((s): s is Segment => s !== null)

/** Rend les segments en Markdown horodaté, prêt à être inséré dans une note. */
export function versMarkdown(segments: Segment[]): string {
  const mmss = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  return segments.map((s) => `**[${mmss(s.start)}]** ${s.texte}`).join('\n\n')
}
