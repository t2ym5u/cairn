/**
 * Choix des polices.
 *
 * **Aucune police n'est chargée depuis le réseau** : ce serait contraire au
 * « 100 % local » et obligerait à ouvrir la liste blanche d'hôtes qui protège
 * la clé d'API. On ne propose donc que ce que le système fournit déjà, plus un
 * champ libre pour une police installée à la main.
 */

export type RolePolice = 'interface' | 'notes' | 'code'

export interface Police {
  key: string
  name: string
  /** Pile CSS complète, repli compris. */
  pile: string
}

/** Repli de dernier recours, par rôle. */
const REPLI: Record<RolePolice, string> = {
  interface: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  notes: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  code: 'ui-monospace, Menlo, monospace',
}

const SANS: Police[] = [
  { key: 'systeme', name: 'Système', pile: `ui-sans-serif, ${REPLI.interface}` },
  { key: 'helvetica', name: 'Helvetica Neue', pile: `"Helvetica Neue", ${REPLI.interface}` },
  { key: 'avenir', name: 'Avenir Next', pile: `"Avenir Next", Avenir, ${REPLI.interface}` },
  { key: 'optima', name: 'Optima', pile: `Optima, ${REPLI.interface}` },
  { key: 'futura', name: 'Futura', pile: `Futura, ${REPLI.interface}` },
]

const SERIF: Police[] = [
  { key: 'newyork', name: 'New York', pile: `ui-serif, "New York", Georgia, serif` },
  { key: 'charter', name: 'Charter', pile: `Charter, Georgia, serif` },
  { key: 'palatino', name: 'Palatino', pile: `Palatino, "Palatino Linotype", Georgia, serif` },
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
 * Choix proposés par rôle.
 *
 * Les notes acceptent une serif : c'est le seul endroit où l'on lit longtemps,
 * et c'est là que ça change quelque chose.
 */
export const CHOIX: Record<RolePolice, Police[]> = {
  interface: SANS,
  notes: [...SANS, ...SERIF],
  code: MONO,
}

/** Valeur indiquant qu'une police est saisie à la main. */
export const PERSONNALISE = 'perso'

/**
 * Rend un nom de famille sûr à insérer dans une déclaration CSS.
 *
 * Liste **blanche** plutôt que noire : un nom de police n'a besoin que de
 * lettres, chiffres, espaces, tirets, points et tirets bas. Tout le reste est
 * retiré, ce qui ferme la question de l'injection sans avoir à énumérer les
 * caractères dangereux.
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
 * Pile CSS pour un rôle.
 *
 * Un choix inconnu, ou un nom personnalisé irrecevable, retombe sur la
 * première entrée du rôle plutôt que de produire une règle CSS cassée.
 */
export function pileDe(role: RolePolice, key: string, personnalise = ''): string {
  if (key === PERSONNALISE) {
    const famille = citerFamille(personnalise)
    return famille ? `${famille}, ${REPLI[role]}` : CHOIX[role][0].pile
  }
  return (CHOIX[role].find((p) => p.key === key) ?? CHOIX[role][0]).pile
}
