import { describe, expect, it } from 'vitest'
import { urlEditeur } from './external-editor'

describe('urlEditeur', () => {
  it('construit une URL VS Code depuis un chemin absolu', () => {
    expect(urlEditeur('vscode', '/Users/moi/projets/app')).toBe(
      'vscode://file/Users/moi/projets/app',
    )
  })

  it('utilise le schéma de Cursor', () => {
    expect(urlEditeur('cursor', '/a/b')).toBe('cursor://file/a/b')
  })

  it("rend null pour l'application par défaut", () => {
    expect(urlEditeur('systeme', '/a/b')).toBeNull()
  })

  it('encode segment par segment, sans échapper les séparateurs', () => {
    // Encoding the whole path would destroy the path's structure.
    expect(urlEditeur('vscode', '/Users/moi/mon projet/sous dossier')).toBe(
      'vscode://file/Users/moi/mon%20projet/sous%20dossier',
    )
  })

  it('tolère les barres obliques superflues', () => {
    expect(urlEditeur('vscode', '//a//b/')).toBe('vscode://file/a/b')
  })
})
