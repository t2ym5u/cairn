import { describe, expect, it } from 'vitest'
import { toBlocks, toFragments } from './docx-model'

const genres = (md: string) => toBlocks(md).map((b) => b.genre)

describe('toBlocks', () => {
  it('reconnaît les titres, paragraphes et traits', () => {
    expect(genres('# Un\n\ndu texte\n\n---\n')).toEqual([
      'titre',
      'paragraphe',
      'separator',
    ])
  })

  it('recolle un paragraphe réparti sur plusieurs lignes', () => {
    const b = toBlocks('une phrase\ncoupée en deux\n')
    expect(b).toEqual([{ genre: 'paragraphe', texte: 'une phrase coupée en deux' }])
  })

  it('distingue une tâche d’une puce ordinaire', () => {
    expect(toBlocks('- [ ] à faire\n- [x] faite\n- une puce\n')).toEqual([
      { genre: 'tache', texte: 'à faire', fait: false },
      { genre: 'tache', texte: 'faite', fait: true },
      { genre: 'puce', texte: 'une puce', niveau: 0 },
    ])
  })

  it('garde le niveau d’imbrication des puces, plafonné', () => {
    const b = toBlocks('- a\n  - b\n        - trop profond\n')
    expect(b.map((x) => (x.genre === 'puce' ? x.niveau : -1))).toEqual([0, 1, 3])
  })

  it('garde le contenu d’une clôture tel quel', () => {
    const b = toBlocks('```ts\nconst x = 1\n  indenté\n```\n')
    expect(b).toEqual([{ genre: 'code', texte: 'const x = 1\n  indenté' }])
  })

  it('ne confond pas un titre dans une clôture', () => {
    expect(genres('```\n# pas un titre\n```\n')).toEqual(['code'])
  })

  it('garde le contenu d’une clôture jamais refermée', () => {
    expect(genres('```\ndu code')).toEqual(['code'])
  })

  it('lit un tableau, en-tête compris', () => {
    const b = toBlocks('| a | b |\n| --- | --- |\n| 1 | 2 |\n')
    expect(b).toEqual([
      {
        genre: 'tableau',
        lignes: [
          ['a', 'b'],
          ['1', '2'],
        ],
      },
    ])
  })

  it('ne prend pas pour un tableau une ligne isolée qui commence par une barre', () => {
    expect(genres('| pas un tableau\n')).toEqual(['paragraphe'])
  })

  it('déséchappe une barre à l’intérieur d’une cellule', () => {
    const b = toBlocks('| a | b |\n| --- | --- |\n| x \\| y | 2 |\n')
    expect(b[0].genre === 'tableau' && b[0].lignes[1][0]).toBe('x | y')
  })

  /** Un encadré devient une citation dont le type ouvre le texte. */
  it('transforme un encadré en citation étiquetée', () => {
    expect(toBlocks('> [!attention]\n> du texte\n')).toEqual([
      { genre: 'citation', texte: 'ATTENTION — ' },
      { genre: 'citation', texte: 'du texte' },
    ])
  })

  it('ignore le frontmatter', () => {
    expect(genres('---\ntitre: A\n---\ndu texte\n')).toEqual(['paragraphe'])
  })
})

describe('toFragments', () => {
  it('sépare gras, italique et monospace', () => {
    expect(toFragments('du **gras** et de l’*italique* et du `code`')).toEqual([
      { texte: 'du ' },
      { texte: 'gras', gras: true },
      { texte: ' et de l’' },
      { texte: 'italique', italique: true },
      { texte: ' et du ' },
      { texte: 'code', mono: true },
    ])
  })

  it('accepte les deux notations du gras et de l’italique', () => {
    expect(toFragments('__a__ et _b_')).toEqual([
      { texte: 'a', gras: true },
      { texte: ' et ' },
      { texte: 'b', italique: true },
    ])
  })

  /** Hors du coffre, un wikilink ne mène nulle part : il reste lisible. */
  it('réduit un wikilink à son libellé', () => {
    expect(toFragments('voir [[projets/refonte|la refonte]]')).toEqual([
      { texte: 'voir ' },
      { texte: 'la refonte', italique: true },
    ])
    expect(toFragments('[[notes/x]]')).toEqual([{ texte: 'notes/x', italique: true }])
  })

  it('laisse un texte nu en un seul fragment', () => {
    expect(toFragments('rien de spécial')).toEqual([{ texte: 'rien de spécial' }])
  })
})
