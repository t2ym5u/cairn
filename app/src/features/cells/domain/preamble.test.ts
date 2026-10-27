import { describe, expect, it } from 'vitest'
import { mergeVariables, injectedLines, preamble } from './preamble'

describe('mergeVariables', () => {
  it('la note l’emporte sur le coffre', () => {
    expect(mergeVariables({ env: 'prod', url: 'a' }, { env: 'staging' })).toEqual({
      env: 'staging',
      url: 'a',
    })
  })

  it('tolère l’absence de l’une ou de l’autre', () => {
    expect(mergeVariables(undefined, undefined)).toEqual({})
    expect(mergeVariables({ a: 1 }, undefined)).toEqual({ a: 1 })
    expect(mergeVariables(undefined, { a: 1 })).toEqual({ a: 1 })
  })
})

describe('preamble', () => {
  it('ne déclare rien quand il n’y a rien à déclarer', () => {
    expect(preamble({}, {})).toBe('')
  })

  it('déclare chaque source indépendamment', () => {
    expect(preamble({ ouvertes: [] }, {})).toContain('const hub =')
    expect(preamble({ ouvertes: [] }, {})).not.toContain('const vars =')
    expect(preamble({}, { env: 'prod' })).toContain('const vars = {"env":"prod"}')
  })

  it('échappe ce qui casserait le code injecté', () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: c'est ce qu'on teste
    const p = preamble({}, { x: 'a\n`b`${c}' })
    expect(p).toContain(String.raw`\n`)
    expect(() =>
      JSON.parse(p.slice(p.indexOf('{'), p.lastIndexOf('}') + 1)),
    ).not.toThrow()
  })

  it('finit par un saut de ligne : la cellule garde sa première ligne', () => {
    expect(preamble({}, { a: 1 }).endsWith('\n')).toBe(true)
  })
})

describe('injectedLines', () => {
  it('compte ce qu’il faut retrancher d’un numéro de ligne rapporté', () => {
    expect(injectedLines('')).toBe(0)
    expect(injectedLines(preamble({ a: [] }, {}))).toBe(1)
    expect(injectedLines(preamble({ a: [] }, { b: 1 }))).toBe(2)
  })
})
