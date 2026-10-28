/**
 * @vitest-environment jsdom
 *
 * Round-trip fidelity of the Milkdown editor.
 *
 * A WYSIWYG editor over a Markdown file **rewrites** it on every save:
 * anything it does not model is destroyed. This test is the guarantee that our
 * constructs survive — it must run before any change to the editor.
 *
 * It builds its editor from `roundTripPlugins`, the same list `BlockEditor`
 * uses, and that is the point: it used to build its own and guarantee the
 * fidelity of an editor nobody ships.
 */
import { Editor, editorViewOptionsCtx, defaultValueCtx, rootCtx } from '@milkdown/core'
import { history } from '@milkdown/plugin-history'
import { commonmark } from '@milkdown/preset-commonmark'
import { gfm } from '@milkdown/preset-gfm'
import { getMarkdown } from '@milkdown/utils'
import { preserveCallouts } from './milkdown/callout'
import { roundTripPlugins } from './milkdown/plugins'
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

async function roundTrip(source: string): Promise<string> {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const editor = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root)
      ctx.set(defaultValueCtx, source)
      ctx.update(editorViewOptionsCtx, (p) => ({ ...p, editable: () => true }))
    })
    .use(commonmark)
    .use(gfm)
    .use(history)
    .use(roundTripPlugins)
    .create()
  // `preserveCallouts` is part of the editor's output contract: it is
  // applied here the way it is in `BlockEditor`.
  const output = preserveCallouts(editor.action(getMarkdown()))
  await editor.destroy()
  return output
}

let output = ''

beforeAll(async () => {
  output = await roundTrip(SOURCE)
}, 30_000)

describe('aller-retour Milkdown', () => {
  it('preserves a fence with simple info', () => {
    expect(output).toContain('```hub')
  })

  it('preserves a fence’s « meta » — `ts run`, not `ts`', () => {
    // This is the expected breaking point: mdast puts `run` into `meta`, which
    // the default ProseMirror schema does not carry.
    expect(output).toContain('```ts run')
  })

  it('preserves wikilinks without escaping them', () => {
    expect(output).toContain('[[projets/personal-hub]]')
    expect(output).toContain('[[notes/x|autre nom]]')
  })

  it('preserves the checkboxes', () => {
    expect(output).toContain('[ ]')
    expect(output).toContain('[x]')
  })

  it('preserves a callout’s marker', () => {
    expect(output).toContain('> [!attention]')
    expect(output).not.toContain('\\[!')
  })

  /**
   * The Markdown the « / » menu inserts for a callout must produce a real
   * quote, not a paragraph starting with « > » — which would come back
   * escaped as `\>` and would no longer be a callout at all.
   */
  it('turns the Markdown inserted for a callout into a real quote', async () => {
    const out = await roundTrip('> [!note]\n> \n')
    expect(out.trimStart().startsWith('>')).toBe(true)
    expect(out).not.toContain('\\>')
  })

  it('is stable: a second pass changes nothing more', async () => {
    // The property that really matters. Opening and saving a note without
    // editing it must produce no drift, otherwise every read would dirty the
    // vault's Git history.
    const second = await roundTrip(output)
    expect(second).toBe(output)
  }, 30_000)

  it('keeps the body of fences intact', () => {
    expect(output).toContain('types: [action]')
    expect(output).toContain('console.log(1)')
  })
})
