import { describe, expect, it } from 'vitest'
import { DisplayableError, messageOf } from './errors'

const t = (cle: string, params: Record<string, string | number> = {}) =>
  cle === 'erreur.modeleIntrouvable' ? `Modèle introuvable : ${params.chemin}` : cle

describe('DisplayableError', () => {
  it('stays an Error: it throws, catches and logs', () => {
    const e = new DisplayableError('erreur.x')
    expect(e).toBeInstanceOf(Error)
    // The message carries the key: a trace with no translator is still traceable.
    expect(e.message).toBe('erreur.x')
  })
})

describe('messageOf', () => {
  it('translates what carries a key, with its parameters', () => {
    const e = new DisplayableError('erreur.modeleIntrouvable', { chemin: '/a/b.bin' })
    expect(messageOf(e, t)).toBe('Modèle introuvable : /a/b.bin')
  })

  it('leaves alone a message we did not write', () => {
    expect(messageOf(new Error('ENOENT: no such file'), t)).toBe('ENOENT: no such file')
    expect(messageOf('chaîne nue', t)).toBe('chaîne nue')
  })
})
