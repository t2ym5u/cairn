import { describe, expect, it } from 'vitest'
import { MARKER, readEmitted } from './emitted'

const marked = (name: string, value: unknown) => MARKER + JSON.stringify({ name, value })

describe('readEmitted', () => {
  it('separates what the cell printed from what it assigned', () => {
    const out = ['Bonjour', marked('total', 42), 'Au revoir'].join('\n')
    expect(readEmitted(out)).toEqual({
      text: 'Bonjour\nAu revoir',
      variables: { total: 42 },
    })
  })

  it('keeps the last assignment to a name', () => {
    const out = [marked('n', 1), marked('n', 2)].join('\n')
    expect(readEmitted(out).variables).toEqual({ n: 2 })
  })

  it('carries anything JSON carries', () => {
    const out = [marked('l', [1, 2]), marked('o', { a: 'b' }), marked('z', null)].join(
      '\n',
    )
    expect(readEmitted(out).variables).toEqual({ l: [1, 2], o: { a: 'b' }, z: null })
  })

  it('leaves ordinary output alone, markers or not', () => {
    expect(readEmitted('a\nb')).toEqual({ text: 'a\nb', variables: {} })
    expect(readEmitted('')).toEqual({ text: '', variables: {} })
  })

  /**
   * Output that vanishes is worse than output that looks odd — and a kept
   * line is the only way one would ever see that something went wrong here.
   */
  it('shows a malformed marker rather than swallowing it', () => {
    const broken = `${MARKER}{pas du json`
    expect(readEmitted(broken)).toEqual({ text: broken, variables: {} })
    const nameless = MARKER + JSON.stringify({ value: 1 })
    expect(readEmitted(nameless)).toEqual({ text: nameless, variables: {} })
  })

  it('is not fooled by a line that merely talks about a marker', () => {
    // The separator is a control character: nothing one types produces it.
    const prose = 'cairn:var {"name":"faux","value":1}'
    expect(readEmitted(prose)).toEqual({ text: prose, variables: {} })
  })
})
