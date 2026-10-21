/**
 * Mise en forme des valeurs de frontmatter pour l'affichage.
 *
 * Un `Array.join()` naïf rend « [object Object] » dès qu'un champ contient des
 * objets — c'est le cas de `jalons`. On descend donc dans les structures.
 */

/** Un champ structuré rendu en lignes : une par élément, avec son état éventuel. */
export interface Ligne {
  text: string
  /** `true`/`false` pour un élément cochable, `undefined` sinon. */
  reached?: boolean
}

/**
 * Libellés des clés affichées.
 *
 * Les champs imbriqués — un jalon, par exemple — sont rendus génériquement :
 * sans cette table, le nom du champ dans le code (`due`) apparaîtrait tel quel
 * dans une interface française.
 */
const LIBELLE_CLE: Record<string, string> = {
  due: 'échéance',
  start: 'début',
  status: 'statut',
  project: 'projet',
}

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Aplatit un objet en « clé: valeur », en ignorant les champs d'état déjà rendus. */
function objetEnTexte(o: Record<string, unknown>): string {
  const parts = Object.entries(o)
    .filter(([key, v]) => key !== 'reached' && v !== undefined && v !== null && v !== '')
    .map(([key, v]) =>
      key === 'title' || key === 'nom'
        ? String(v)
        : `${LIBELLE_CLE[key] ?? key} ${formaterScalaire(v)}`,
    )
  return parts.join(' · ') || '—'
}

function formaterScalaire(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (Array.isArray(v)) return v.map(formaterScalaire).join(', ')
  if (estObjet(v)) return objetEnTexte(v)
  if (typeof v === 'boolean') return v ? 'oui' : 'non'
  return String(v)
}

/**
 * Rend une valeur de frontmatter en lignes affichables.
 *
 * Une valeur simple donne une ligne ; un tableau d'objets en donne une par
 * élément, avec l'état `atteint` séparé pour être affiché comme une case.
 */
export function formaterChamp(value: unknown): Ligne[] {
  if (Array.isArray(value)) {
    if (!value.length) return []
    if (value.every((v) => !estObjet(v))) {
      return [{ text: value.map(formaterScalaire).join(', ') }]
    }
    return value.map((v) =>
      estObjet(v)
        ? { text: objetEnTexte(v), reached: typeof v.reached === 'boolean' ? v.reached : undefined }
        : { text: formaterScalaire(v) },
    )
  }
  if (estObjet(value)) return [{ text: objetEnTexte(value) }]
  return [{ text: formaterScalaire(value) }]
}
