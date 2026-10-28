/**
 * The plugins that change what the editor **writes back**, in one place.
 *
 * `milkdown.test.ts` used to build its own editor — `commonmark`, `gfm`,
 * `history`, `fidelity` — while `BlockEditor.vue` built another. The test
 * therefore guaranteed the round trip of an editor nobody ships, and adding a
 * plugin to the component was covered by nothing. `trailing` is the reason
 * that mattered: it keeps an empty paragraph at the end of the document,
 * which is exactly the sort of thing that adds a newline to every note of a
 * vault on save.
 *
 * What belongs here is anything that can touch the document. What stays in
 * the component is what needs something the test has no business building: a
 * block handle, a slash callback, an image base, a settings-dependent keymap.
 */
import { clipboard } from '@milkdown/plugin-clipboard'
import { cursor } from '@milkdown/plugin-cursor'
import { indent } from '@milkdown/plugin-indent'
import { trailing } from '@milkdown/plugin-trailing'
import { fidelity } from './fidelity'

export const roundTripPlugins = [fidelity, clipboard, cursor, indent, trailing].flat()
