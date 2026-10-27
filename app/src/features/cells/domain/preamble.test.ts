import { describe, expect, it } from 'vitest'
import { mergeVariables, injectedLines, preamble } from './preamble'

describe('mergeVariables', () => {
  it('the note wins over the vault', () => {
    expect(mergeVariables({ env: 'prod', url: 'a' }, { env: 'staging' })).toEqual({
      env: 'staging',
      url: 'a',
    })
  })

  it('tolerates either one being absent', () => {
    expect(mergeVariables(undefined, undefined)).toEqual({})
    expect(mergeVariables({ a: 1 }, undefined)).toEqual({ a: 1 })
    expect(mergeVariables(undefined, { a: 1 })).toEqual({ a: 1 })
  })
})

describe('preamble', () => {
  it('declares nothing when there is nothing to declare', () => {
    expect(preamble({}, {})).toBe('')
  })

  it('declares each source independently', () => {
    expect(preamble({ ouvertes: [] }, {})).toContain('const hub =')
    expect(preamble({ ouvertes: [] }, {})).not.toContain('const vars =')
    expect(preamble({}, { env: 'prod' })).toContain('const vars = {"env":"prod"}')
  })

  it('escapes what would break the injected code', () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: that is what is under test
    const p = preamble({}, { x: 'a\n`b`${c}' })
    expect(p).toContain(String.raw`\n`)
    expect(() =>
      JSON.parse(p.slice(p.indexOf('{'), p.lastIndexOf('}') + 1)),
    ).not.toThrow()
  })

  it('ends on a line break: the cell keeps its first line', () => {
    expect(preamble({}, { a: 1 }).endsWith('\n')).toBe(true)
  })
})

describe('injectedLines', () => {
  it('counts what to subtract from a reported line number', () => {
    expect(injectedLines('')).toBe(0)
    expect(injectedLines(preamble({ a: [] }, {}))).toBe(1)
    expect(injectedLines(preamble({ a: [] }, { b: 1 }))).toBe(2)
  })
})
