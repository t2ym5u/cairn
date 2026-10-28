import { describe, expect, it } from 'vitest'
import { MARKER } from './emitted'
import { mergeVariables, injectedLines, preamble } from './preamble'

describe('mergeVariables', () => {
  it('the note wins over the vault', () => {
    expect(mergeVariables({ env: 'prod', url: 'a' }, { env: 'staging' })).toEqual({
      env: 'staging',
      url: 'a',
    })
  })

  it('what a cell computed wins over both', () => {
    // More recent than the configuration it was computed from.
    expect(mergeVariables({ n: 1 }, { n: 2 }, { n: 3 })).toEqual({ n: 3 })
  })

  it('tolerates any one being absent', () => {
    expect(mergeVariables(undefined, undefined)).toEqual({})
    expect(mergeVariables({ a: 1 }, undefined)).toEqual({ a: 1 })
    expect(mergeVariables(undefined, { a: 1 })).toEqual({ a: 1 })
    expect(mergeVariables(undefined, undefined, { a: 1 })).toEqual({ a: 1 })
  })
})

describe('preamble', () => {
  it('declares `hub` only when there is something to query', () => {
    expect(preamble({}, {})).not.toContain('const hub =')
    expect(preamble({ openOnes: [] }, {})).toContain('const hub =')
  })

  /**
   * `vars` used to be skipped when empty, to spare the cell a line of offset.
   * It can no longer be: a cell with no variable to read may still have one to
   * write, and the proxy is its only way out.
   */
  it('always declares `vars`, even with nothing in it', () => {
    expect(preamble({}, {})).toContain('const vars = new Proxy({}')
    expect(preamble({}, { env: 'prod' })).toContain('new Proxy({"env":"prod"}')
  })

  it('keeps the whole prelude to one line per declaration', () => {
    // Every injected line shifts the cell's own, and the line numbers a stack
    // trace reports with them.
    expect(injectedLines(preamble({ a: [] }, { b: 1 }))).toBe(2)
  })

  it('carries the marker the output is read back with', () => {
    expect(preamble({}, {})).toContain(JSON.stringify(MARKER))
  })

  it('escapes what would break the injected code', () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: that is what is under test
    const p = preamble({}, { x: 'a\n`b`${c}' })
    expect(p).toContain(String.raw`\n`)
    // The proxy's own handler carries braces too, so the value is taken by
    // its bounds rather than by the first `{` in the line.
    const debut = p.indexOf('new Proxy(') + 'new Proxy('.length
    const value = p.slice(debut, p.indexOf(' as Record', debut))
    expect(() => JSON.parse(value)).not.toThrow()
    // biome-ignore lint/suspicious/noTemplateCurlyInString: that is what is under test
    expect(JSON.parse(value)).toEqual({ x: 'a\n`b`${c}' })
  })

  it('ends on a line break: the cell keeps its first line', () => {
    expect(preamble({}, { a: 1 }).endsWith('\n')).toBe(true)
  })
})

describe('injectedLines', () => {
  it('counts what to subtract from a reported line number', () => {
    expect(injectedLines('')).toBe(0)
    expect(injectedLines(preamble({}, {}))).toBe(1)
    expect(injectedLines(preamble({ a: [] }, {}))).toBe(2)
  })
})
