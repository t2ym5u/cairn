import { describe, expect, it } from 'vitest'
import { fusionnerVariables, lignesInjectees, preambule } from './preamble'

describe('fusionnerVariables', () => {
  it('la note l’emporte sur le coffre', () => {
    expect(fusionnerVariables({ env: 'prod', url: 'a' }, { env: 'staging' })).toEqual({
      env: 'staging',
      url: 'a',
    })
  })

  it('tolère l’absence de l’une ou de l’autre', () => {
    expect(fusionnerVariables(undefined, undefined)).toEqual({})
    expect(fusionnerVariables({ a: 1 }, undefined)).toEqual({ a: 1 })
    expect(fusionnerVariables(undefined, { a: 1 })).toEqual({ a: 1 })
  })
})

describe('preambule', () => {
  it('ne déclare rien quand il n’y a rien à déclarer', () => {
    expect(preambule({}, {})).toBe('')
  })

  it('déclare chaque source indépendamment', () => {
    expect(preambule({ ouvertes: [] }, {})).toContain('const hub =')
    expect(preambule({ ouvertes: [] }, {})).not.toContain('const vars =')
    expect(preambule({}, { env: 'prod' })).toContain('const vars = {"env":"prod"}')
  })

  it('échappe ce qui casserait le code injecté', () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: c'est ce qu'on teste
    const p = preambule({}, { x: 'a\n`b`${c}' })
    expect(p).toContain(String.raw`\n`)
    expect(() =>
      JSON.parse(p.slice(p.indexOf('{'), p.lastIndexOf('}') + 1)),
    ).not.toThrow()
  })

  it('finit par un saut de ligne : la cellule garde sa première ligne', () => {
    expect(preambule({}, { a: 1 }).endsWith('\n')).toBe(true)
  })
})

describe('lignesInjectees', () => {
  it('compte ce qu’il faut retrancher d’un numéro de ligne rapporté', () => {
    expect(lignesInjectees('')).toBe(0)
    expect(lignesInjectees(preambule({ a: [] }, {}))).toBe(1)
    expect(lignesInjectees(preambule({ a: [] }, { b: 1 }))).toBe(2)
  })
})
