import { describe, expect, it } from 'vitest'
import { absolutePath } from './paths'

const roots = { home: '/Users/moi', vault: '/Users/moi/coffre' }

describe('absolutePath', () => {
  it('resolves a note identifier against the vault', () => {
    // The case that never worked: `entity.id` went straight to the opener.
    expect(absolutePath('projets/refonte.md', roots)).toBe(
      '/Users/moi/coffre/projets/refonte.md',
    )
  })

  it('expands the home directory', () => {
    expect(absolutePath('~/code/app', roots)).toBe('/Users/moi/code/app')
    expect(absolutePath('~', roots)).toBe('/Users/moi')
  })

  it('leaves an absolute path alone', () => {
    expect(absolutePath('/Applications/Preview.app', roots)).toBe(
      '/Applications/Preview.app',
    )
  })

  it('folds the separators where the two halves meet', () => {
    expect(absolutePath('a.md', { home: '/h', vault: '/v/' })).toBe('/v/a.md')
  })

  it('refuses a relative path with no vault to resolve it against', () => {
    // Handing it on would resolve it against the process's working directory.
    expect(absolutePath('a.md', { home: '/h', vault: null })).toBeNull()
  })

  it('refuses an empty path', () => {
    expect(absolutePath('  ', roots)).toBeNull()
  })
})
