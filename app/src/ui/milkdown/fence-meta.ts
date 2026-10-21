/**
 * Rustine : faire porter `meta` au nœud de clôture Milkdown.
 *
 * L'information d'une clôture Markdown est `lang meta` — pour ` ```ts run `,
 * `lang` vaut `ts` et `meta` vaut `run`. Le nœud `code_block` par défaut ne
 * porte que `language`, donc l'enregistrement réécrit ` ```ts ` et **les
 * cellules cessent d'être exécutables**.
 *
 * Ce fichier n'a pas vocation à durer : si Milkdown porte `meta` en amont, il
 * se supprime entièrement, et `milkdown.test.ts` dira s'il manque quelque chose.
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
          // `undefined` plutôt que chaîne vide : sinon remark écrit une espace
          // parasite après la langue.
          meta: node.attrs.meta || undefined,
        })
      },
    },
  }
})
