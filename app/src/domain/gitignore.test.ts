import { describe, expect, it } from 'vitest'
import { completer, REGLES } from './gitignore'

describe('completer', () => {
  it('creates the rules in an empty file', () => {
    const r = completer('')!
    for (const regle of REGLES) expect(r).toContain(regle)
  })

  it('returns null when everything is already there', () => {
    // No pointless write: it would produce a stray commit.
    expect(completer(REGLES.join('\n'))).toBeNull()
  })

  it("adds only what is missing", () => {
    const r = completer('_audio/\n')!
    expect(r).toContain('.DS_Store')
    expect(r.match(/_audio\//g)).toHaveLength(1)
  })

  it('preserves the existing content', () => {
    const r = completer('node_modules\n*.log\n')!
    expect(r).toContain('node_modules')
    expect(r).toContain('*.log')
  })

  it("ignores spaces around an existing rule", () => {
    expect(completer('  _audio/  \n.DS_Store')).toBeNull()
  })
})
