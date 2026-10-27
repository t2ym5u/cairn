import { describe, expect, it } from 'vitest'
import { ErreurAffichable, messageDe } from './errors'

const t = (cle: string, params: Record<string, string | number> = {}) =>
  cle === 'erreur.modeleIntrouvable' ? `Modèle introuvable : ${params.chemin}` : cle

describe('ErreurAffichable', () => {
  it('reste une Error : elle se jette, se capture et se journalise', () => {
    const e = new ErreurAffichable('erreur.x')
    expect(e).toBeInstanceOf(Error)
    // Le message porte la clé : une trace sans translator reste traçable.
    expect(e.message).toBe('erreur.x')
  })
})

describe('messageDe', () => {
  it('traduit ce qui porte une clé, avec ses paramètres', () => {
    const e = new ErreurAffichable('erreur.modeleIntrouvable', { chemin: '/a/b.bin' })
    expect(messageDe(e, t)).toBe('Modèle introuvable : /a/b.bin')
  })

  it('laisse tel quel un message qu’on n’a pas écrit', () => {
    expect(messageDe(new Error('ENOENT: no such file'), t)).toBe('ENOENT: no such file')
    expect(messageDe('chaîne nue', t)).toBe('chaîne nue')
  })
})
