/**
 * Font selection.
 *
 * **No font is ever loaded over the network**: that would break the local-only
 * constraint and force opening the host allow-list that protects the API key.
 * So only what the system already provides is offered, plus a free field for a
 * font installed by hand.
 */

export type RolePolice = 'interface' | 'notes' | 'code'

export interface Police {
  key: string
  name: string
  /** Complete CSS stack, fallbacks included. */
  pile: string
}

/** Last-resort fallback, per role. */
const REPLI: Record<RolePolice, string> = {
  interface: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  notes: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  code: 'ui-monospace, Menlo, monospace',
}

const SANS: Police[] = [
  { key: 'systeme', name: 'Système', pile: `ui-sans-serif, ${REPLI.interface}` },
  {
    key: 'helvetica',
    name: 'Helvetica Neue',
    pile: `"Helvetica Neue", ${REPLI.interface}`,
  },
  {
    key: 'avenir',
    name: 'Avenir Next',
    pile: `"Avenir Next", Avenir, ${REPLI.interface}`,
  },
  { key: 'optima', name: 'Optima', pile: `Optima, ${REPLI.interface}` },
  { key: 'futura', name: 'Futura', pile: `Futura, ${REPLI.interface}` },
]

const SERIF: Police[] = [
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

const MONO: Police[] = [
  { key: 'systeme', name: 'Système', pile: `ui-monospace, "SF Mono", ${REPLI.code}` },
  { key: 'menlo', name: 'Menlo', pile: `Menlo, ${REPLI.code}` },
  { key: 'monaco', name: 'Monaco', pile: `Monaco, ${REPLI.code}` },
  { key: 'courier', name: 'Courier', pile: `"Courier New", Courier, ${REPLI.code}` },
  { key: 'andale', name: 'Andale Mono', pile: `"Andale Mono", ${REPLI.code}` },
]

/**
 * Choices offered per role.
 *
 * Notes accept a serif: it is the one place where one reads at length, and the
 * one place where it makes a difference.
 */
export const CHOIX: Record<RolePolice, Police[]> = {
  interface: SANS,
  notes: [...SANS, ...SERIF],
  code: MONO,
}

/** Marker value meaning the font name is typed by hand. */
export const PERSONNALISE = 'perso'

/**
 * Makes a family name safe to drop into a CSS declaration.
 *
 * An **allow**-list rather than a deny-list: a font name only needs letters,
 * digits, spaces, hyphens, dots and underscores. Everything else is stripped,
 * which settles the injection question without enumerating what is dangerous.
 */
export function citerFamille(raw: string): string | null {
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
export function pileDe(role: RolePolice, key: string, personnalise = ''): string {
  if (key === PERSONNALISE) {
    const famille = citerFamille(personnalise)
    return famille ? `${famille}, ${REPLI[role]}` : CHOIX[role][0].pile
  }
  return (CHOIX[role].find((p) => p.key === key) ?? CHOIX[role][0]).pile
}
