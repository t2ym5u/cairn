/**
 * @vitest-environment jsdom
 *
 * Round-trip fidelity of the Milkdown editor.
 *
 * A WYSIWYG editor over a Markdown file **rewrites** it on every save:
 * anything it does not model is destroyed. This test is the guarantee that our
 * constructs survive — it must run before any change to the editor.
 */
import { Editor, editorViewOptionsCtx, defaultValueCtx, rootCtx } from '@milkdown/core'
import { history } from '@milkdown/plugin-history'
import { commonmark } from '@milkdown/preset-commonmark'
import { gfm } from '@milkdown/preset-gfm'
import { getMarkdown } from '@milkdown/utils'
import { preserverEncadres } from './milkdown/callout'
import { fidelite } from './milkdown/fidelity'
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
  '> [!attention]',
  '> Un encadré, qui est une citation marquée.',
  '',
].join('\n')

async function allerRetour(source: string): Promise<string> {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const editeur = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root)
      ctx.set(defaultValueCtx, source)
      ctx.update(editorViewOptionsCtx, (p) => ({ ...p, editable: () => true }))
    })
    .use(commonmark)
    .use(gfm)
    .use(history)
    .use(fidelite)
    .create()
  // `preserverEncadres` fait partie du contrat de sortie de l'éditeur : il
  // est appliqué ici comme il l'est dans `BlockEditor`.
  const output = preserverEncadres(editeur.action(getMarkdown()))
  await editeur.destroy()
  return output
}

let output = ''

beforeAll(async () => {
  output = await allerRetour(SOURCE)
}, 30_000)

describe('aller-retour Milkdown', () => {
  it('préserve une clôture à info simple', () => {
    expect(output).toContain('```hub')
  })

  it('préserve le « meta » d\'une clôture — `ts run`, pas `ts`', () => {
    // This is the expected breaking point: mdast puts `run` into `meta`, which
    // the default ProseMirror schema does not carry.
    expect(output).toContain('```ts run')
  })

  it('préserve les wikilinks sans les échapper', () => {
    expect(output).toContain('[[projets/personal-hub]]')
    expect(output).toContain('[[notes/x|autre nom]]')
  })

  it('préserve les cases à cocher', () => {
    expect(output).toContain('[ ]')
    expect(output).toContain('[x]')
  })

  it('préserve le marqueur d’un encadré', () => {
    expect(output).toContain('> [!attention]')
    expect(output).not.toContain('\\[!')
  })

  /**
   * Le Markdown que le menu « / » insère pour un encadré doit produire une
   * vraie citation, et non un paragraphe commençant par « > » — qui
   * reviendrait échappé en `\>` et ne serait plus un encadré du tout.
   */
  it('fait du Markdown inséré pour un encadré une vraie citation', async () => {
    const out = await allerRetour('> [!note]\n> \n')
    expect(out.trimStart().startsWith('>')).toBe(true)
    expect(out).not.toContain('\\>')
  })

  it('est stable : un second passage ne modified plus rien', async () => {
    // The property that really matters. Opening and saving a note without
    // editing it must produce no drift, otherwise every read would dirty the
    // vault's Git history.
    const second = await allerRetour(output)
    expect(second).toBe(output)
  }, 30_000)

  it('conserve le corps des clôtures intact', () => {
    expect(output).toContain('types: [action]')
    expect(output).toContain('console.log(1)')
  })
})
