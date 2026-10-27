import { describe, expect, it } from 'vitest'
import { cheminJoint, extension, markdownJoint, nomSur } from './attachments'

const QUAND = new Date('2026-10-21T09:05:30Z')

describe('extension', () => {
  it('déduit du type MIME', () => {
    expect(extension('image/png')).toBe('png')
    expect(extension('image/svg+xml')).toBe('svg')
  })

  it('retombe sur le nom quand le type est inconnu', () => {
    expect(extension('application/x-truc', 'schema.drawio')).toBe('drawio')
    expect(extension('application/x-truc', 'croquis.excalidraw')).toBe('excalidraw')
  })

  it('rend « bin » quand rien ne renseigne', () => {
    expect(extension('application/x-truc')).toBe('bin')
  })
})

describe('nomSur', () => {
  it('retire accents, extension et ponctuation', () => {
    expect(nomSur("Schéma d'architecture (v2).png")).toBe('schema-d-architecture-v2')
  })

  it('ne rend jamais une chaîne vide', () => {
    expect(nomSur('!!!.png')).toBe('fichier')
  })
})

describe('cheminJoint', () => {
  it("préfixe par l'horodatage pour un tri chronologique", () => {
    expect(cheminJoint('image/png', 'Photo.PNG', [], QUAND)).toBe(
      '_fichiers/2026-10-21-09-05-30-photo.png',
    )
  })

  it("nomme « colle » un contenu sans nom d'origine", () => {
    expect(cheminJoint('image/png', undefined, [], QUAND)).toContain('-colle.png')
  })

  it("suffixe plutôt que d'écraser", () => {
    const pris = ['_fichiers/2026-10-21-09-05-30-a.png']
    expect(cheminJoint('image/png', 'a.png', pris, QUAND)).toBe(
      '_fichiers/2026-10-21-09-05-30-a-2.png',
    )
  })
})

describe('markdownJoint', () => {
  it('affiche une image et lie le reste', () => {
    expect(markdownJoint('_fichiers/a.png', 'image/png', 'a.png')).toBe(
      '![a](_fichiers/a.png)',
    )
    expect(markdownJoint('_fichiers/a.pdf', 'application/pdf', 'a.pdf')).toBe(
      '[a](_fichiers/a.pdf)',
    )
  })
})
