/**
 * @vitest-environment jsdom
 *
 * Fidélité de l'aller-retour Milkdown.
 *
 * Un éditeur WYSIWYG au-dessus d'un fichier Markdown le **réécrit** à chaque
 * enregistrement : tout ce qu'il ne modélise pas est détruit. Ce test est la
 * garantie que nos constructions survivent — il doit tourner avant toute
 * évolution de l'éditeur.
 */
import { Editor, editorViewOptionsCtx, defaultValueCtx, rootCtx } from '@milkdown/core'
import { history } from '@milkdown/plugin-history'
import { commonmark } from '@milkdown/preset-commonmark'
import { gfm } from '@milkdown/preset-gfm'
import { getMarkdown } from '@milkdown/utils'
import { fidelite } from './milkdown/fidelite'
import { beforeAll, describe, expect, it } from 'vitest'

const SOURCE = [
  '# Titre',
  '',
  'Un lien [[projets/personal-hub]] et un alias [[notes/x|autre nom]].',
  '',
  '```hub',
  'titre: Actions',
  'vue: table',
  'types: [action]',
  '```',
  '',
  '```ts run',
  'console.log(1)',
  '```',
  '',
  '- [ ] Une action à cocher',
  '- [x] Une action faite',
  '',
].join('\n')

async function allerRetour(source: string): Promise<string> {
  const racine = document.createElement('div')
  document.body.appendChild(racine)
  const editeur = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, racine)
      ctx.set(defaultValueCtx, source)
      ctx.update(editorViewOptionsCtx, (p) => ({ ...p, editable: () => true }))
    })
    .use(commonmark)
    .use(gfm)
    .use(history)
    .use(fidelite)
    .create()
  const sortie = editeur.action(getMarkdown())
  await editeur.destroy()
  return sortie
}

let sortie = ''

beforeAll(async () => {
  sortie = await allerRetour(SOURCE)
}, 30_000)

describe('aller-retour Milkdown', () => {
  it('préserve une clôture à info simple', () => {
    expect(sortie).toContain('```hub')
  })

  it('préserve le « meta » d\'une clôture — `ts run`, pas `ts`', () => {
    // C'est le point de rupture attendu : mdast range `run` dans `meta`, que le
    // schéma ProseMirror par défaut ne porte pas.
    expect(sortie).toContain('```ts run')
  })

  it('préserve les wikilinks sans les échapper', () => {
    expect(sortie).toContain('[[projects/personal-hub]]')
    expect(sortie).toContain('[[notes/x|autre nom]]')
  })

  it('préserve les cases à cocher', () => {
    expect(sortie).toContain('[ ]')
    expect(sortie).toContain('[x]')
  })

  it('est stable : un second passage ne modified plus rien', async () => {
    // La propriété qui compte vraiment. Ouvrir et enregistrer une note sans
    // l'éditer ne doit produire aucune dérive, sinon chaque consultation
    // salirait l'historique Git du coffre.
    const second = await allerRetour(sortie)
    expect(second).toBe(sortie)
  }, 30_000)

  it('conserve le corps des clôtures intact', () => {
    expect(sortie).toContain('types: [action]')
    expect(sortie).toContain('console.log(1)')
  })
})
