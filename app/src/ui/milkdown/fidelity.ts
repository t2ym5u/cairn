/**
 * What Milkdown needs so the round trip stays faithful.
 *
 * A WYSIWYG editor rewrites the Markdown file on every save: anything it does
 * not model is destroyed. Two of our constructs did not survive, and
 * `milkdown.test.ts` established that before a single line of interface was
 * written:
 *
 * - ` ```ts run ` became ` ```ts `  → see `fence-meta.ts` (a patch);
 * - `[[link]]` became `\[\[link]]` → see `wikilink.ts` (a feature).
 *
 * The two are kept apart on purpose: the patch disappears if Milkdown carries
 * `meta` upstream, the wikilink is here to stay.
 *
 * **Change nothing here without rerunning `milkdown.test.ts`** — in particular
 * the stability case, which guarantees that opening and saving a note without
 * touching it does not dirty the vault's Git history.
 */
import { clotureAvecMeta } from './fence-meta'
import { wikilink } from './wikilink'

export const fidelite = [clotureAvecMeta, ...wikilink].flat()
