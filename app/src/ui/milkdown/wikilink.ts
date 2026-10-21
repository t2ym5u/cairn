/**
 * Les wikilinks `[[cible]]` et `[[cible|alias]]` comme nœud à part entière.
 *
 * Markdown ne connaît pas cette construction : laissée en texte, elle ressort
 * échappée en `\[\[cible]]` et cesse d'être un lien. On en fait donc un vrai
 * nœud en ligne — ce qui le rend aussi cliquable dans l'éditeur.
 *
 * Contrairement à `cloture-meta.ts`, ce fichier est une fonctionnalité durable :
 * c'est ici que viendront la complétion des cibles et l'affichage du title de
 * la note plutôt que de son chemin.
 */
import type { MarkdownNode } from '@milkdown/transformer'
import { $nodeSchema, $remark } from '@milkdown/utils'

const MOTIF = /\[\[([^\]\n]+?)\]\]/g

interface NoeudWikilink extends MarkdownNode {
  type: 'wikilink'
  value: string
  alias?: string
}

/** Découpe un nœud texte sur les `[[…]]`. Rend une liste vide s'il n'y en a pas. */
function decouper(texte: string): MarkdownNode[] {
  const sortie: MarkdownNode[] = []
  let dernier = 0
  for (const m of texte.matchAll(MOTIF)) {
    const i = m.index!
    if (i > dernier) {
      sortie.push({ type: 'text', value: texte.slice(dernier, i) } as MarkdownNode)
    }
    const [cible, alias] = m[1].split('|')
    sortie.push({ type: 'wikilink', value: cible.trim(), alias: alias?.trim() } as NoeudWikilink)
    dernier = i + m[0].length
  }
  if (!sortie.length) return []
  if (dernier < texte.length) {
    sortie.push({ type: 'text', value: texte.slice(dernier) } as MarkdownNode)
  }
  return sortie
}

/**
 * Parcours récursif : remplace les nœuds texte contenant des wikilinks.
 *
 * Typé sur `unknown` : l'arbre reçu est un `Root` de mdast, dont les types ne
 * coïncident pas avec `MarkdownNode` de Milkdown bien qu'il s'agisse de la
 * même structure.
 */
function transformer(noeud: unknown): void {
  const enfants = (noeud as { children?: MarkdownNode[] }).children
  if (!enfants) return
  const sortie: MarkdownNode[] = []
  for (const enfant of enfants) {
    if (enfant.type === 'text' && typeof enfant.value === 'string') {
      const morceaux = decouper(enfant.value)
      sortie.push(...(morceaux.length ? morceaux : [enfant]))
    } else {
      transformer(enfant)
      sortie.push(enfant)
    }
  }
  ;(noeud as { children: MarkdownNode[] }).children = sortie
}

export const wikilinkRemark = $remark('wikilink', () => {
  // Fonction classique et non fléchée : `this` porte le registre unified, où
  // l'on déclare comment réécrire le nœud en Markdown.
  return function (this: { data: () => { toMarkdownExtensions?: unknown[] } }) {
    const data = this.data()
    const extensions = (data.toMarkdownExtensions ??= [])
    extensions.push({
      handlers: {
        wikilink: (n: NoeudWikilink) =>
          n.alias ? `[[${n.value}|${n.alias}]]` : `[[${n.value}]]`,
      },
    })
    return (tree: unknown) => transformer(tree)
  }
})

/** Nœud en ligne, insécable : le lien est une unité, pas du texte éditable. */
export const wikilinkSchema = $nodeSchema('wikilink', () => ({
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  attrs: { cible: { default: '' }, alias: { default: '' } },
  parseDOM: [
    {
      tag: 'a[data-lien]',
      getAttrs: (dom) => ({
        cible: (dom as HTMLElement).dataset.lien ?? '',
        alias: (dom as HTMLElement).dataset.alias ?? '',
      }),
    },
  ],
  toDOM: (node) => [
    'a',
    {
      'data-lien': node.attrs.cible,
      'data-alias': node.attrs.alias,
      class: 'wikilink',
      href: '#',
    },
    node.attrs.alias || node.attrs.cible,
  ],
  parseMarkdown: {
    match: (node) => node.type === 'wikilink',
    runner: (state, node, type) => {
      state.addNode(type, {
        cible: (node.value as string) ?? '',
        alias: ((node as NoeudWikilink).alias as string) ?? '',
      })
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === 'wikilink',
    runner: (state, node) => {
      state.addNode('wikilink', undefined, node.attrs.cible, {
        alias: node.attrs.alias || undefined,
      })
    },
  },
}))

export const wikilink = [wikilinkRemark, wikilinkSchema].flat()
