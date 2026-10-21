/**
 * Makes images display inside the block editor.
 *
 * A note references its attachments by a **relative** path (ADR-0001), which a
 * webview cannot load: it has to go through the `asset:` protocol. The preview
 * already resolves them; without this the same note showed broken images the
 * moment one switched to editing.
 *
 * The base URL is a module-level value rather than a Milkdown context slice.
 * A slice has to be set from `.config()`, which runs before the plugin that
 * declares it is registered — and a throw there takes the **whole editor**
 * down, block handles included. A single editor is mounted at a time, so a
 * module value costs nothing and cannot fail.
 */
import { imageSchema } from '@milkdown/preset-commonmark'
import { resolveAsset } from '../../domain/render'

let base = ''

/** Called before mounting the editor. */
export const definirBaseImages = (url: string): void => {
  base = url
}

export const images = imageSchema.extendSchema((prev) => (ctx) => {
  const schema = prev(ctx)
  return {
    ...schema,
    toDOM: (node) => [
      'img',
      { ...node.attrs, src: resolveAsset(String(node.attrs.src ?? ''), base) },
    ],
  }
})
