import { describe, expect, it } from 'vitest'
import { preserveCallouts } from './callout'

describe('preserveCallouts', () => {
  it('gives an escaped callout its marker back', () => {
    expect(preserveCallouts('> \\[!attention]\n> Du texte.\n')).toBe(
      '> [!attention]\n> Du texte.\n',
    )
  })

  it('accepts indentation and compound types', () => {
    expect(preserveCallouts('  >  \\[!mon-type]')).toBe('  >  [!mon-type]')
  })

  /**
   * The one mistake that would change the note's meaning: turning a paragraph
   * into a quote. With no marker there is doubt, so we abstain.
   */
  it('does not touch an escaped `>` with no marker', () => {
    const textOf = '\\> une citation littérale\n'
    expect(preserveCallouts(textOf)).toBe(textOf)
  })

  it('leaves alone a bracket that is not a marker', () => {
    expect(preserveCallouts('> \\[lien]\n')).toBe('> \\[lien]\n')
    expect(preserveCallouts('> \\[!]\n')).toBe('> \\[!]\n')
  })

  it('acts only at the start of a line', () => {
    expect(preserveCallouts('du texte > \\[!note]')).toBe('du texte > \\[!note]')
  })
})

describe('repairing an escaped quote', () => {
  /**
   * The case we lived through: the callout had never been a quote, and came
   * back fully escaped. We only repair it when the first line carries a
   * marker — a shape nobody writes on purpose.
   */
  it('gives a fully escaped callout its quote back', () => {
    expect(
      preserveCallouts('\\> \\[!attention]\n\\> Enregistrer suppose l’accord.\n'),
    ).toBe('> [!attention]\n> Enregistrer suppose l’accord.\n')
  })

  it('stops at the end of the block', () => {
    expect(preserveCallouts('\\> \\[!note]\n\\> dedans\n\nun paragraphe\n')).toBe(
      '> [!note]\n> dedans\n\nun paragraphe\n',
    )
  })

  it('does not touch a `\\>` with no marker — there, doubt exists', () => {
    const textOf = '\\> une citation que l’utilisateur a voulue littérale\n'
    expect(preserveCallouts(textOf)).toBe(textOf)
  })

  it('does not wake a block whose marker comes further down', () => {
    const textOf = '\\> du texte\n\\> \\[!note]\n'
    expect(preserveCallouts(textOf)).toBe(textOf)
  })
})
