import { describe, expect, it } from 'vitest'
import { complete, RULES } from './gitignore'

describe('complete', () => {
  it('creates the rules in an empty file', () => {
    const r = complete('')!
    for (const regle of RULES) expect(r).toContain(regle)
  })

  it('returns null when everything is already there', () => {
    // No pointless write: it would produce a stray commit.
    expect(complete(RULES.join('\n'))).toBeNull()
  })

  it('adds only what is missing', () => {
    const r = complete('_audio/\n')!
    expect(r).toContain('.DS_Store')
    expect(r.match(/_audio\//g)).toHaveLength(1)
  })

  it('preserves the existing content', () => {
    const r = complete('node_modules\n*.log\n')!
    expect(r).toContain('node_modules')
    expect(r).toContain('*.log')
  })

  it('ignores spaces around an existing rule', () => {
    expect(complete('  _audio/  \n.DS_Store')).toBeNull()
  })
})
