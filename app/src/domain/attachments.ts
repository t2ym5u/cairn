/**
 * Files attached to notes: images, diagram exports, attachments.
 *
 * They are written into the vault and referenced by a **relative** path — which
 * keeps them readable from Obsidian or any other Markdown editor, and portable
 * if the vault moves.
 */

export const DOSSIER_FICHIERS = '_fichiers'

/**
 * Where recordings go.
 *
 * Here rather than in the audio adapter: the vault's `.gitignore` and the
 * orphan report both need it, and neither has any business importing from a
 * feature.
 */
export const DOSSIER_AUDIO = '_audio'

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

/** Extension from a MIME type, falling back to the original file name. */
export function extension(type: string, name?: string): string {
  if (EXTENSIONS[type]) return EXTENSIONS[type]
  // Up to twelve characters: « drawio » is six, « excalidraw » is ten.
  const depuisNom = name?.match(/\.([a-z0-9]{1,12})$/i)?.[1]
  return depuisNom?.toLowerCase() ?? 'bin'
}

/** Transliterates into a safe file name, free of accents and spaces. */
export function nomSur(raw: string): string {
  return (
    raw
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
 * Destination path for an attachment, made unique by its timestamp.
 *
 * The timestamp comes first: the folder then sorts chronologically, which is
 * the order in which one looks for an attachment.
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

/** Markdown to insert: an image is displayed, anything else becomes a link. */
export const markdownJoint = (path: string, type: string, name?: string): string => {
  const etiquette = name ? nomSur(name) : 'fichier'
  return estImage(type) ? `![${etiquette}](${path})` : `[${etiquette}](${path})`
}
