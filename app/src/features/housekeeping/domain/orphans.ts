/**
 * Attachments no note refers to any more.
 *
 * Deleting a note leaves its images behind. Nothing breaks — which is exactly
 * why it goes unnoticed, and why `_fichiers/` fills up with files whose note
 * disappeared two years ago.
 *
 * **Nothing is deleted automatically.** A file can be referenced from outside
 * the vault, or kept on purpose; and an attachment removed by mistake is not
 * recoverable from the note that no longer mentions it. The list is produced,
 * the decision is the user's.
 */
import { DOSSIER_AUDIO } from '../../../domain/attachments'

/** Markdown image, Markdown link, and the `asset:` form the preview writes. */
const REFERENCES = [
  /!\[[^\]]*\]\(([^)\s]+)/g,
  /(?<!!)\[[^\]]*\]\(([^)\s]+)/g,
  /<img[^>]+src="([^"]+)"/g,
]

/** A reference as written in a note, reduced to a vault path. */
function normaliser(brut: string): string | null {
  const propre = decodeURI(brut.trim())
    .replace(/^asset:\/\/[^/]*\//, '')
    .replace(/^\.?\//, '')
    .split('#')[0]
    .split('?')[0]
  if (!propre || /^[a-z][a-z0-9+.-]*:/i.test(propre)) return null
  return propre
}

/** Every vault file a note points at. */
export function referencees(contenus: string[]): Set<string> {
  const out = new Set<string>()
  for (const contenu of contenus) {
    for (const motif of REFERENCES) {
      for (const m of contenu.matchAll(motif)) {
        const chemin = normaliser(m[1])
        if (chemin) out.add(chemin)
      }
    }
  }
  return out
}

/**
 * Files present in the vault that nothing refers to.
 *
 * Audio recordings are left out: a recording belongs to its meeting through
 * the `audio` frontmatter field, not through a link in the body, and listing
 * them all as orphans would bury the real ones.
 */
export function orphelins(
  fichiers: string[],
  contenus: string[],
  audio: string[],
): string[] {
  const vues = referencees(contenus)
  const gardes = new Set(audio.map((a) => a.replace(/^\.?\//, '')))
  return fichiers
    .filter((f) => !vues.has(f))
    .filter((f) => !gardes.has(f))
    .filter((f) => !f.startsWith(`${DOSSIER_AUDIO}/`))
    .sort()
}
