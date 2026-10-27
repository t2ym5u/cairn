import { describe, expect, it } from 'vitest'
import { editorUrl } from './external-editor'

describe('editorUrl', () => {
  it('construit une URL VS Code depuis un chemin absolu', () => {
    expect(editorUrl('vscode', '/Users/moi/projets/app')).toBe(
      'vscode://file/Users/moi/projets/app',
    )
  })

  it('uses Cursor’s scheme', () => {
    expect(editorUrl('cursor', '/a/b')).toBe('cursor://file/a/b')
  })

  it('returns null for the default application', () => {
    expect(editorUrl('systemDark', '/a/b')).toBeNull()
  })

  it('encodes segment by segment, without escaping the separators', () => {
    // Encoding the whole path would destroy the path's structure.
    expect(editorUrl('vscode', '/Users/moi/mon projet/sous dossier')).toBe(
      'vscode://file/Users/moi/mon%20projet/sous%20dossier',
    )
  })

  it('tolerates superfluous slashes', () => {
    expect(editorUrl('vscode', '//a//b/')).toBe('vscode://file/a/b')
  })
})
