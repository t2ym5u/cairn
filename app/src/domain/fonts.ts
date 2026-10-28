/**
 * Font selection.
 *
 * **No font is ever loaded over the network**: that would break the local-only
 * constraint and force opening the host allow-list that protects the API key.
 * So only what the system already provides is offered, plus a free field for a
 * font installed by hand.
 */

export type FontRole = 'interface' | 'notes' | 'code'

export interface Font {
  key: string
  name: string
  /**
   * Translation key, for the one choice that is not a proper noun.
   *
   * Every other family here is named after itself — Helvetica is Helvetica in
   * any language — so `name` is shown as it stands. « Système » is a label,
   * and it was showing up in the English interface.
   */
  labelKey?: string
  /** Complete CSS stack, fallbacks included. */
  pile: string
}

/** Last-resort fallback, per role. */
const FALLBACK: Record<FontRole, string> = {
  interface: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  notes: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  code: 'ui-monospace, Menlo, monospace',
}

const SANS: Font[] = [
  {
    key: 'system',
    name: 'Système',
    labelKey: 'font.system',
    pile: `ui-sans-serif, ${FALLBACK.interface}`,
  },
  {
    key: 'helvetica',
    name: 'Helvetica Neue',
    pile: `"Helvetica Neue", ${FALLBACK.interface}`,
  },
  {
    key: 'avenir',
    name: 'Avenir Next',
    pile: `"Avenir Next", Avenir, ${FALLBACK.interface}`,
  },
  { key: 'optima', name: 'Optima', pile: `Optima, ${FALLBACK.interface}` },
  { key: 'futura', name: 'Futura', pile: `Futura, ${FALLBACK.interface}` },
]

const SERIF: Font[] = [
  { key: 'newyork', name: 'New York', pile: `ui-serif, "New York", Georgia, serif` },
  { key: 'charter', name: 'Charter', pile: `Charter, Georgia, serif` },
  {
    key: 'palatino',
    name: 'Palatino',
    pile: `Palatino, "Palatino Linotype", Georgia, serif`,
  },
  { key: 'baskerville', name: 'Baskerville', pile: `Baskerville, Georgia, serif` },
  { key: 'georgia', name: 'Georgia', pile: `Georgia, serif` },
]

const MONO: Font[] = [
  {
    key: 'system',
    name: 'Système',
    labelKey: 'font.system',
    pile: `ui-monospace, "SF Mono", ${FALLBACK.code}`,
  },
  { key: 'menlo', name: 'Menlo', pile: `Menlo, ${FALLBACK.code}` },
  { key: 'monaco', name: 'Monaco', pile: `Monaco, ${FALLBACK.code}` },
  { key: 'courier', name: 'Courier', pile: `"Courier New", Courier, ${FALLBACK.code}` },
  { key: 'andale', name: 'Andale Mono', pile: `"Andale Mono", ${FALLBACK.code}` },
]

/**
 * Choices offered per role.
 *
 * Notes accept a serif: it is the one place where one reads at length, and the
 * one place where it makes a difference.
 */
export const CHOICES: Record<FontRole, Font[]> = {
  interface: SANS,
  notes: [...SANS, ...SERIF],
  code: MONO,
}

/** Marker value meaning the font name is typed by hand. */
export const CUSTOM = 'perso'

/**
 * Makes a family name safe to drop into a CSS declaration.
 *
 * An **allow**-list rather than a deny-list: a font name only needs letters,
 * digits, spaces, hyphens, dots and underscores. Everything else is stripped,
 * which settles the injection question without enumerating what is dangerous.
 */
export function quoteFamily(raw: string): string | null {
  const clean = raw
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean || clean.length > 64) return null
  return /^[\p{L}\p{N}_-]+$/u.test(clean) ? clean : `"${clean}"`
}

/**
 * CSS stack for a role.
 *
 * An unknown choice, or an unacceptable custom name, falls back to the role's
 * first entry rather than producing a broken CSS rule.
 */
export function stackOf(role: FontRole, key: string, personnalise = ''): string {
  if (key === CUSTOM) {
    const family = quoteFamily(personnalise)
    return family ? `${family}, ${FALLBACK[role]}` : CHOICES[role][0].pile
  }
  return (CHOICES[role].find((p) => p.key === key) ?? CHOICES[role][0]).pile
}
