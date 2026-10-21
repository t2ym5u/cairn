/**
 * A patch: making Milkdown's fence node carry `meta`.
 *
 * A Markdown fence's info string is `lang meta` — for ` ```ts run `, `lang` is
 * `ts` and `meta` is `run`. The default `code_block` node only carries
 * `language`, so saving rewrites ` ```ts ` and **cells stop being runnable**.
 *
 * This file is not meant to last: if Milkdown carries `meta` upstream it can be
 * deleted outright, and `milkdown.test.ts` will say whether anything is missing.
 */
import { codeBlockSchema } from '@milkdown/preset-commonmark'

export const clotureAvecMeta = codeBlockSchema.extendSchema((prev) => (ctx) => {
  const base = prev(ctx)
  return {
    ...base,
    attrs: { ...base.attrs, meta: { default: '' } },
    parseMarkdown: {
      match: base.parseMarkdown.match,
      runner: (state, node, type) => {
        state.openNode(type, {
          language: (node.lang as string) ?? '',
          meta: (node.meta as string) ?? '',
        })
        state.addText((node.value as string) ?? '')
        state.closeNode()
      },
    },
    toMarkdown: {
      match: base.toMarkdown.match,
      runner: (state, node) => {
        state.addNode('code', undefined, node.textContent, {
          lang: node.attrs.language,
          // `undefined` rather than an empty string: otherwise remark writes a stray
          // space after the language.
          meta: node.attrs.meta || undefined,
        })
      },
    },
  }
})
