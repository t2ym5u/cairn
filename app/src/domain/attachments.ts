/**
 * Fichiers joints aux notes : images, exports de diagrammes, pièces jointes.
 *
 * Ils sont écrits dans le coffre et référencés par un chemin **relatif** — ce
 * qui les rend lisibles depuis Obsidian comme depuis n'importe quel éditeur
 * Markdown, et portables si le coffre déménage.
 */

export const DOSSIER_FICHIERS = '_fichiers'

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
}

export const estImage = (type: string): boolean => type.startsWith('image/')

/** Extension depuis un type MIME, ou depuis le nom d'origin en secours. */
export function extension(type: string, nom?: string): string {
  if (EXTENSIONS[type]) return EXTENSIONS[type]
  // Jusqu'à douze caractères : « drawio » en fait six, « excalidraw » dix.
  const depuisNom = nom?.match(/\.([a-z0-9]{1,12})$/i)?.[1]
  return depuisNom?.toLowerCase() ?? 'bin'
}

/** Translittère en nom de fichier sûr, sans accent ni espace. */
export function nomSur(brut: string): string {
  return (
    brut
      .replace(/\.[^.]*$/, '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'fichier'
  )
}

/**
 * Chemin de destination d'un fichier joint, unique par horodatage.
 *
 * L'horodatage précède le nom : le dossier se trie chronologiquement, ce qui
 * est l'ordre dans lequel on cherche une pièce jointe.
 */
export function cheminJoint(
  type: string,
  nomOrigine: string | undefined,
  pris: Iterable<string>,
  maintenant = new Date(),
): string {
  const horodatage = maintenant.toISOString().slice(0, 19).replace(/[:T]/g, '-')
  const base = nomOrigine ? nomSur(nomOrigine) : 'colle'
  const ext = extension(type, nomOrigine)
  const occupes = new Set(pris)

  let candidat = `${DOSSIER_FICHIERS}/${horodatage}-${base}.${ext}`
  for (let n = 2; occupes.has(candidat); n++) {
    candidat = `${DOSSIER_FICHIERS}/${horodatage}-${base}-${n}.${ext}`
  }
  return candidat
}

/** Markdown d'insertion : une image s'affiche, le reste devient un lien. */
export const markdownJoint = (chemin: string, type: string, nom?: string): string => {
  const etiquette = nom ? nomSur(nom) : 'fichier'
  return estImage(type) ? `![${etiquette}](${chemin})` : `[${etiquette}](${chemin})`
}
