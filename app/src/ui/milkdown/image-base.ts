/**
 * Makes images display inside the block editor.
 *
 * A note references its attachments by a **relative** path (ADR-0001), which a
 * webview cannot load: it has to go through the `asset:` protocol. The preview
 * already resolves them; without this the same note showed broken images the
 * moment one switched to editing.
 *
 * The base URL travels through a context slice rather than a prop, because the
 * schema is built once when the editor is created.
 */
import { imageSchema } from '@milkdown/preset-commonmark'
import { $ctx } from '@milkdown/utils'
import { resolveAsset } from '../../domain/render'

export const vaultBaseCtx = $ctx('', 'vaultBase')

export const imageWithBase = imageSchema.extendSchema((prev) => (ctx) => {
  const base = prev(ctx)
  return {
    ...base,
    toDOM: (node) => [
      'img',
      {
        ...node.attrs,
        src: resolveAsset(String(node.attrs.src ?? ''), ctx.get(vaultBaseCtx.key)),
      },
    ],
  }
})

/** Everything the editor needs for images to resolve. */
export const images = [vaultBaseCtx, imageWithBase].flat()
