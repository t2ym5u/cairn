import { describe, expect, it } from 'vitest'
import { urlEditeur } from './external-editor'

describe('urlEditeur', () => {
  it('construit une URL VS Code depuis un chemin absolu', () => {
    expect(urlEditeur('vscode', '/Users/moi/projets/app')).toBe(
      'vscode://file/Users/moi/projets/app',
    )
  })

  it('uses Cursor’s scheme', () => {
    expect(urlEditeur('cursor', '/a/b')).toBe('cursor://file/a/b')
  })

  it("returns null for the default application", () => {
    expect(urlEditeur('systeme', '/a/b')).toBeNull()
  })

  it('encodes segment by segment, without escaping the separators', () => {
    // Encoding the whole path would destroy the path's structure.
    expect(urlEditeur('vscode', '/Users/moi/mon projet/sous dossier')).toBe(
      'vscode://file/Users/moi/mon%20projet/sous%20dossier',
    )
  })

  it('tolerates superfluous slashes', () => {
    expect(urlEditeur('vscode', '//a//b/')).toBe('vscode://file/a/b')
  })
})
