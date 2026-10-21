/**
 * Ouverture d'un dépôt dans un éditeur de code.
 *
 * On passe par le **schéma d'URL** de l'éditeur plutôt que par son binaire en
 * ligne de commande : `vscode://file/...` fonctionne dès que l'application est
 * installée, sans dépendre de la présence de `code` dans le PATH ni d'une
 * permission d'exécution supplémentaire.
 */

export const EDITEURS = ['vscode', 'cursor', 'systeme'] as const
export type EditeurCode = (typeof EDITEURS)[number]

export const LIBELLE_EDITEUR: Record<EditeurCode, string> = {
  vscode: 'Visual Studio Code',
  cursor: 'Cursor',
  systeme: 'Application par défaut',
}

/** Schéma d'URL de l'éditeur, ou `null` pour laisser le système décider. */
const SCHEMA: Record<EditeurCode, string | null> = {
  vscode: 'vscode',
  cursor: 'cursor',
  systeme: null,
}

/**
 * Construit l'URL d'ouverture d'un chemin **absolu**.
 *
 * Rend `null` pour l'éditeur « système », auquel cas l'appelant ouvre le chemin
 * directement. Chaque segment est encodé séparément : encoder le chemin entier
 * échapperait les séparateurs.
 */
export function urlEditeur(editeur: EditeurCode, cheminAbsolu: string): string | null {
  const schema = SCHEMA[editeur]
  if (!schema) return null
  const segments = cheminAbsolu.split('/').filter(Boolean).map(encodeURIComponent)
  return `${schema}://file/${segments.join('/')}`
}
