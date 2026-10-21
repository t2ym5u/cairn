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
  cle: string
  nom: string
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
  { cle: 'systeme', nom: 'Système', pile: `ui-sans-serif, ${REPLI.interface}` },
  { cle: 'helvetica', nom: 'Helvetica Neue', pile: `"Helvetica Neue", ${REPLI.interface}` },
  { cle: 'avenir', nom: 'Avenir Next', pile: `"Avenir Next", Avenir, ${REPLI.interface}` },
  { cle: 'optima', nom: 'Optima', pile: `Optima, ${REPLI.interface}` },
  { cle: 'futura', nom: 'Futura', pile: `Futura, ${REPLI.interface}` },
]

const SERIF: Police[] = [
  { cle: 'newyork', nom: 'New York', pile: `ui-serif, "New York", Georgia, serif` },
  { cle: 'charter', nom: 'Charter', pile: `Charter, Georgia, serif` },
  { cle: 'palatino', nom: 'Palatino', pile: `Palatino, "Palatino Linotype", Georgia, serif` },
  { cle: 'baskerville', nom: 'Baskerville', pile: `Baskerville, Georgia, serif` },
  { cle: 'georgia', nom: 'Georgia', pile: `Georgia, serif` },
]

const MONO: Police[] = [
  { cle: 'systeme', nom: 'Système', pile: `ui-monospace, "SF Mono", ${REPLI.code}` },
  { cle: 'menlo', nom: 'Menlo', pile: `Menlo, ${REPLI.code}` },
  { cle: 'monaco', nom: 'Monaco', pile: `Monaco, ${REPLI.code}` },
  { cle: 'courier', nom: 'Courier', pile: `"Courier New", Courier, ${REPLI.code}` },
  { cle: 'andale', nom: 'Andale Mono', pile: `"Andale Mono", ${REPLI.code}` },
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
export function citerFamille(brut: string): string | null {
  const propre = brut
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!propre || propre.length > 64) return null
  return /^[\p{L}\p{N}_-]+$/u.test(propre) ? propre : `"${propre}"`
}

/**
 * Pile CSS pour un rôle.
 *
 * Un choix inconnu, ou un nom personnalisé irrecevable, retombe sur la
 * première entrée du rôle plutôt que de produire une règle CSS cassée.
 */
export function pileDe(role: RolePolice, cle: string, personnalise = ''): string {
  if (cle === PERSONNALISE) {
    const famille = citerFamille(personnalise)
    return famille ? `${famille}, ${REPLI[role]}` : CHOIX[role][0].pile
  }
  return (CHOIX[role].find((p) => p.cle === cle) ?? CHOIX[role][0]).pile
}
