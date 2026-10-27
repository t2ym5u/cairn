import { describe, expect, it } from 'vitest'
import { toBlocks, toFragments } from './docx-model'

const kinds = (md: string) => toBlocks(md).map((b) => b.genre)

describe('toBlocks', () => {
  it('recognises headings, paragraphs and rules', () => {
    expect(kinds('# Un\n\ndu texte\n\n---\n')).toEqual([
      'titre',
      'paragraphe',
      'separator',
    ])
  })

  it('glues back a paragraph spread over several lines', () => {
    const b = toBlocks('une phrase\ncoupée en deux\n')
    expect(b).toEqual([{ genre: 'paragraphe', textOf: 'une phrase coupée en deux' }])
  })

  it('tells a task from an ordinary bullet', () => {
    expect(toBlocks('- [ ] à faire\n- [x] faite\n- une puce\n')).toEqual([
      { genre: 'tache', textOf: 'à faire', fait: false },
      { genre: 'tache', textOf: 'faite', fait: true },
      { genre: 'puce', textOf: 'une puce', level: 0 },
    ])
  })

  it('keeps the nesting level of bullets, capped', () => {
    const b = toBlocks('- a\n  - b\n        - trop profond\n')
    expect(b.map((x) => (x.genre === 'puce' ? x.level : -1))).toEqual([0, 1, 3])
  })

  it('keeps a fence’s content as it stands', () => {
    const b = toBlocks('```ts\nconst x = 1\n  indenté\n```\n')
    expect(b).toEqual([{ genre: 'code', textOf: 'const x = 1\n  indenté' }])
  })

  it('does not mistake a heading inside a fence', () => {
    expect(kinds('```\n# pas un titre\n```\n')).toEqual(['code'])
  })

  it('keeps the content of a fence that was never closed', () => {
    expect(kinds('```\ndu code')).toEqual(['code'])
  })

  it('reads a table, header included', () => {
    const b = toBlocks('| a | b |\n| --- | --- |\n| 1 | 2 |\n')
    expect(b).toEqual([
      {
        genre: 'tableau',
        lines: [
          ['a', 'b'],
          ['1', '2'],
        ],
      },
    ])
  })

  it('does not take a lone line starting with a pipe for a table', () => {
    expect(kinds('| pas un tableau\n')).toEqual(['paragraphe'])
  })

  it('unescapes a pipe inside a cell', () => {
    const b = toBlocks('| a | b |\n| --- | --- |\n| x \\| y | 2 |\n')
    expect(b[0].genre === 'tableau' && b[0].lines[1][0]).toBe('x | y')
  })

  /** A callout becomes a quote whose type opens the text. */
  it('turns a callout into a labelled quote', () => {
    expect(toBlocks('> [!attention]\n> du texte\n')).toEqual([
      { genre: 'citation', textOf: 'ATTENTION — ' },
      { genre: 'citation', textOf: 'du texte' },
    ])
  })

  it('ignores the frontmatter', () => {
    expect(kinds('---\ntitre: A\n---\ndu texte\n')).toEqual(['paragraphe'])
  })
})

describe('toFragments', () => {
  it('tells bold, italic and monospace apart', () => {
    expect(toFragments('du **gras** et de l’*italique* et du `code`')).toEqual([
      { textOf: 'du ' },
      { textOf: 'gras', gras: true },
      { textOf: ' et de l’' },
      { textOf: 'italique', italique: true },
      { textOf: ' et du ' },
      { textOf: 'code', mono: true },
    ])
  })

  it('accepts both notations for bold and italic', () => {
    expect(toFragments('__a__ et _b_')).toEqual([
      { textOf: 'a', gras: true },
      { textOf: ' et ' },
      { textOf: 'b', italique: true },
    ])
  })

  /** Outside the vault a wikilink leads nowhere: it stays readable. */
  it('reduces a wikilink to its label', () => {
    expect(toFragments('voir [[projets/refonte|la refonte]]')).toEqual([
      { textOf: 'voir ' },
      { textOf: 'la refonte', italique: true },
    ])
    expect(toFragments('[[notes/x]]')).toEqual([{ textOf: 'notes/x', italique: true }])
  })

  it('leaves plain text as a single fragment', () => {
    expect(toFragments('rien de spécial')).toEqual([{ textOf: 'rien de spécial' }])
  })
})
