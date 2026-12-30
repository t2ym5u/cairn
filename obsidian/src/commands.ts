/**
 * `open <fichier>`, `code <dossier>` — from a note or from the palette.
 *
 * A short allow-list rather than a shell: the need is to hand a path to the
 * application that owns it, not to script the machine. Each line is split here
 * into a program and its arguments, the program checked against the list, and
 * the whole run without `/bin/sh` — so `open a.pdf; rm -rf ~` opens a file
 * called « a.pdf; » and nothing else.
 *
 * Relative paths resolve against the vault root, which is where one thinks
 * from when writing a note: `open pieces/devis.pdf` means the vault's.
 */
import { expandHome } from './node/process'

export const DEFAULT_COMMANDS = ['open', 'code', 'cursor']

export interface CommandLine {
  program: string
  args: string[]
}

/**
 * Splits one line the way a shell would for words: spaces separate, single
 * and double quotes group, a backslash escapes the next character. Nothing
 * else is interpreted — no variables, no globbing, no `;` or `|`.
 */
export function splitWords(line: string): string[] {
  const words: string[] = []
  let current = ''
  let started = false
  let quote: '"' | "'" | null = null
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quote) {
      if (c === quote) quote = null
      else if (c === '\\' && quote === '"' && i + 1 < line.length) current += line[++i]
      else current += c
    } else if (c === '"' || c === "'") {
      quote = c
      started = true
    } else if (c === '\\' && i + 1 < line.length) {
      current += line[++i]
      started = true
    } else if (/\s/.test(c)) {
      if (started) words.push(current)
      current = ''
      started = false
    } else {
      current += c
      started = true
    }
  }
  if (quote) throw new Error(`Guillemet ${quote} non refermé`)
  if (started) words.push(current)
  return words
}

/** The lines worth running: blank lines and `#` comments are skipped. */
export function parseCommands(text: string): CommandLine[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const [program, ...args] = splitWords(l)
      return { program, args: args.map(expandHome) }
    })
}

/** The first program not on the list, or `null` when every line may run. */
export function firstRefused(lines: CommandLine[], allowed: string[]): string | null {
  return lines.find((l) => !allowed.includes(l.program))?.program ?? null
}

/** `"open, code ,cursor"` → `['open', 'code', 'cursor']`. */
export const parseAllowList = (raw: string): string[] =>
  raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
