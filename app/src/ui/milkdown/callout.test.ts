import { describe, expect, it } from 'vitest'
import { preserverEncadres } from './callout'

describe('preserverEncadres', () => {
  it('rend son marqueur à un encadré échappé', () => {
    expect(preserverEncadres('> \\[!attention]\n> Du texte.\n')).toBe(
      '> [!attention]\n> Du texte.\n',
    )
  })

  it('accepte l’indentation et les types composés', () => {
    expect(preserverEncadres('  >  \\[!mon-type]')).toBe('  >  [!mon-type]')
  })

  /**
   * La seule erreur qui changerait le sens de la note : transformer un
   * paragraphe en citation. Sans marqueur, le doute existe, donc on s'abstient.
   */
  it('ne touche pas à un `>` échappé sans marqueur', () => {
    const texte = '\\> une citation littérale\n'
    expect(preserverEncadres(texte)).toBe(texte)
  })

  it('laisse tranquille un crochet qui n’est pas un marqueur', () => {
    expect(preserverEncadres('> \\[lien]\n')).toBe('> \\[lien]\n')
    expect(preserverEncadres('> \\[!]\n')).toBe('> \\[!]\n')
  })

  it('n’agit qu’en début de ligne', () => {
    expect(preserverEncadres('du texte > \\[!note]')).toBe('du texte > \\[!note]')
  })
})

describe('réparation d’une citation échappée', () => {
  /**
   * Le cas vécu : l'encadré n'avait jamais été une citation, et ressortait
   * entièrement échappé. On ne le répare que lorsque la première ligne porte
   * un marqueur — une forme que personne n'écrit volontairement.
   */
  it('rend sa citation à un encadré entièrement échappé', () => {
    expect(
      preserverEncadres('\\> \\[!attention]\n\\> Enregistrer suppose l’accord.\n'),
    ).toBe('> [!attention]\n> Enregistrer suppose l’accord.\n')
  })

  it('s’arrête à la fin du bloc', () => {
    expect(preserverEncadres('\\> \\[!note]\n\\> dedans\n\nun paragraphe\n')).toBe(
      '> [!note]\n> dedans\n\nun paragraphe\n',
    )
  })

  it('ne touche pas à un `\\>` sans marqueur — là, le doute existe', () => {
    const texte = '\\> une citation que l’utilisateur a voulue littérale\n'
    expect(preserverEncadres(texte)).toBe(texte)
  })

  it('ne réveille pas un bloc dont le marqueur vient plus bas', () => {
    const texte = '\\> du texte\n\\> \\[!note]\n'
    expect(preserverEncadres(texte)).toBe(texte)
  })
})
