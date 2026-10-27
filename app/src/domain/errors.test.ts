import { describe, expect, it } from 'vitest'
import { ErreurAffichable, messageDe } from './errors'

const t = (cle: string, params: Record<string, string | number> = {}) =>
  cle === 'erreur.modeleIntrouvable' ? `Modèle introuvable : ${params.chemin}` : cle

describe('ErreurAffichable', () => {
  it('stays an Error: it throws, catches and logs', () => {
    const e = new ErreurAffichable('erreur.x')
    expect(e).toBeInstanceOf(Error)
    // The message carries the key: a trace with no translator is still traceable.
    expect(e.message).toBe('erreur.x')
  })
})

describe('messageDe', () => {
  it('translates what carries a key, with its parameters', () => {
    const e = new ErreurAffichable('erreur.modeleIntrouvable', { chemin: '/a/b.bin' })
    expect(messageDe(e, t)).toBe('Modèle introuvable : /a/b.bin')
  })

  it('leaves alone a message we did not write', () => {
    expect(messageDe(new Error('ENOENT: no such file'), t)).toBe('ENOENT: no such file')
    expect(messageDe('chaîne nue', t)).toBe('chaîne nue')
  })
})
