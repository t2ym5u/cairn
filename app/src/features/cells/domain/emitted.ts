/**
 * What a cell sends back, on the only channel it has.
 *
 * A cell runs in a Deno process with no network and no disk (ADR-0003), so
 * the one way out is its standard output — which Cairn already captures and
 * displays. A value a cell wants to hand to the next one therefore travels as
 * a line of that output, tagged so it can be told apart from what the cell
 * meant to print.
 *
 * The tag is built from `\u001e`, the ASCII record separator. Nothing one
 * types produces it, so a marker is never a line of prose that happened to
 * look like one — and the lines are taken back out before anything is shown.
 */
import type { Variables } from './preamble'

/** The prefix of an emitted line. Written by the preamble, read back here. */
export const MARKER = '\u001ecairn:var\u001e'

export interface Emitted {
  /** What the cell actually printed, markers removed. */
  text: string
  /** Values it assigned to `vars`, in the order it assigned them. */
  variables: Variables
}

/**
 * Splits a cell's output into what it printed and what it assigned.
 *
 * A malformed marker is kept as ordinary text rather than dropped: output
 * that vanishes is worse than output that looks odd, and it is the only way
 * one would ever see that something went wrong here.
 */
export function readEmitted(stdout: string): Emitted {
  const kept: string[] = []
  const variables: Variables = {}

  for (const line of stdout.split('\n')) {
    if (!line.startsWith(MARKER)) {
      kept.push(line)
      continue
    }
    try {
      const { name, value } = JSON.parse(line.slice(MARKER.length))
      if (typeof name !== 'string') throw new Error('nom absent')
      variables[name] = value
    } catch {
      kept.push(line)
    }
  }

  return { text: kept.join('\n'), variables }
}
