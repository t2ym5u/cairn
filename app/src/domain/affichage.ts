/**
 * Mise en forme des valeurs de frontmatter pour l'affichage.
 *
 * Un `Array.join()` naïf rend « [object Object] » dès qu'un champ contient des
 * objets — c'est le cas de `jalons`. On descend donc dans les structures.
 */

/** Un champ structuré rendu en lignes : une par élément, avec son état éventuel. */
export interface Ligne {
  texte: string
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
    .filter(([cle, v]) => cle !== 'reached' && v !== undefined && v !== null && v !== '')
    .map(([cle, v]) =>
      cle === 'title' || cle === 'nom'
        ? String(v)
        : `${LIBELLE_CLE[cle] ?? cle} ${formaterScalaire(v)}`,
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
export function formaterChamp(valeur: unknown): Ligne[] {
  if (Array.isArray(valeur)) {
    if (!valeur.length) return []
    if (valeur.every((v) => !estObjet(v))) {
      return [{ texte: valeur.map(formaterScalaire).join(', ') }]
    }
    return valeur.map((v) =>
      estObjet(v)
        ? { texte: objetEnTexte(v), reached: typeof v.reached === 'boolean' ? v.reached : undefined }
        : { texte: formaterScalaire(v) },
    )
  }
  if (estObjet(valeur)) return [{ texte: objetEnTexte(valeur) }]
  return [{ texte: formaterScalaire(valeur) }]
}
