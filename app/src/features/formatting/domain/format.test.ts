import { describe, expect, it } from 'vitest'
import { formatMarkdown, DEFAULT_RULES } from './format'

const f = (md: string) => formatMarkdown(md, DEFAULT_RULES)

describe('the boundaries', () => {
  /**
   * The guarantee everything else rests on: a fence is code, and a trailing
   * space inside it is sometimes meant.
   */
  it('never touches the content of a fence', () => {
    const md = [
      '```ts run',
      'const x = 1   ',
      '',
      '',
      '',
      '* pas une puce',
      '```',
      '',
    ].join('\n')
    expect(f(md)).toBe(md)
  })

  it('ne touche jamais au frontmatter', () => {
    const md = '---\ntitre: Un   \ntags:\n  - a\n---\ndu texte\n'
    expect(f(md)).toContain('titre: Un   ')
    expect(f(md)).toContain('  - a')
  })

  it('picks its work back up after the fence', () => {
    expect(f('```\ntel quel   \n```\n* après\n')).toBe('```\ntel quel   \n```\n- après\n')
  })

  it('tolerates a fence never closed, without rewriting everything', () => {
    const md = '# Titre\n\n```ts\ndu code   \n'
    expect(f(md)).toContain('du code   ')
  })
})

describe('the rules', () => {
  it('unifie les puces sur `-`', () => {
    expect(f('* un\n+ deux\n- trois\n')).toBe('- un\n- deux\n- trois\n')
  })

  it('leaves a numbered list alone', () => {
    expect(f('1. un\n2. deux\n')).toBe('1. un\n2. deux\n')
  })

  it('retire les espaces de fin', () => {
    expect(f('du texte   \n')).toBe('du texte\n')
  })

  /**
   * Two trailing spaces are a hard line break — Markdown's oldest and least
   * visible construct. Removing it would join two lines the author meant to
   * keep apart.
   */
  it('preserves a hard line break, normalising it to two spaces', () => {
    expect(f('une ligne    \nla next\n')).toBe('une ligne  \nla next\n')
  })

  it('reduces blank lines to a single one', () => {
    expect(f('un\n\n\n\n\ndeux\n')).toBe('un\n\ndeux\n')
  })

  it('gives headings air on both sides', () => {
    expect(f('du texte\n## Titre\nla suite\n')).toBe('du texte\n\n## Titre\n\nla suite\n')
  })

  it('adds nothing before a heading at the top of a note', () => {
    expect(f('# Titre\n\ndu texte\n')).toBe('# Titre\n\ndu texte\n')
  })

  it('termine par exactement un saut de ligne', () => {
    expect(f('du texte')).toBe('du texte\n')
    expect(f('du texte\n\n\n')).toBe('du texte\n')
  })

  it('leaves an empty note empty, rather than putting a line break in it', () => {
    expect(f('')).toBe('')
    expect(f('\n\n')).toBe('')
  })
})

describe('les constructions du produit', () => {
  /** What a generic formatter would destroy. */
  it('escapes neither wikilink, callout, task, nor query block', () => {
    const md = [
      '> [!attention]',
      '> Voir [[projets/refonte]] et [[notes/x|un alias]].',
      '',
      '- [ ] une tâche',
      '- [x] une faite',
      '',
      '```hub',
      'titre: Actions',
      'vue: table',
      '```',
      '',
    ].join('\n')
    expect(f(md)).toBe(md)
  })
})

describe('idempotence', () => {
  /**
   * Formatting that does not converge rewrites the note on every save and
   * pollutes the Git history while changing nothing.
   */
  it('converges: a second pass changes nothing more', () => {
    const md = '# A\ndu texte   \n\n\n\n* un\n+ deux\n## B\nfin'
    const une = f(md)
    expect(f(une)).toBe(une)
  })
})

describe('the rules switch off one by one', () => {
  it('honours a disabled format', () => {
    const md = '* un\n'
    expect(formatMarkdown(md, { ...DEFAULT_RULES, puces: false })).toBe(md)
  })

  it('does nothing when everything is switched off', () => {
    const md = '# A\ndu texte   \n\n\n\n* un'
    const aucune = {
      puces: false,
      espacesFinaux: false,
      lignesVides: false,
      titres: false,
      finDeFichier: false,
    }
    expect(formatMarkdown(md, aucune)).toBe(md)
  })
})
