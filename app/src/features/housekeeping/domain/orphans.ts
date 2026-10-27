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
import { AUDIO_FOLDER } from '../../../domain/attachments'

/** Markdown image, Markdown link, and the `asset:` form the preview writes. */
const REFERENCES = [
  /!\[[^\]]*\]\(([^)\s]+)/g,
  /(?<!!)\[[^\]]*\]\(([^)\s]+)/g,
  /<img[^>]+src="([^"]+)"/g,
]

/** A reference as written in a note, reduced to a vault path. */
function vaultPath(raw: string): string | null {
  const cleaned = decodeURI(raw.trim())
    .replace(/^asset:\/\/[^/]*\//, '')
    .replace(/^\.?\//, '')
    .split('#')[0]
    .split('?')[0]
  if (!cleaned || /^[a-z][a-z0-9+.-]*:/i.test(cleaned)) return null
  return cleaned
}

/** Every vault file a note points at. */
export function referenced(contents: string[]): Set<string> {
  const out = new Set<string>()
  for (const content of contents) {
    for (const pattern of REFERENCES) {
      for (const m of content.matchAll(pattern)) {
        const path = vaultPath(m[1])
        if (path) out.add(path)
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
export function orphans(
  fileList: string[],
  contents: string[],
  audio: string[],
): string[] {
  const vues = referenced(contents)
  const guards = new Set(audio.map((a) => a.replace(/^\.?\//, '')))
  return fileList
    .filter((f) => !vues.has(f))
    .filter((f) => !guards.has(f))
    .filter((f) => !f.startsWith(`${AUDIO_FOLDER}/`))
    .sort()
}
