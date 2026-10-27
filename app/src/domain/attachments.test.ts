import { describe, expect, it } from 'vitest'
import { attachmentPath, extension, attachmentMarkdown, nameOn } from './attachments'

const WHEN = new Date('2026-10-21T09:05:30Z')

describe('extension', () => {
  it('infers from the MIME type', () => {
    expect(extension('image/png')).toBe('png')
    expect(extension('image/svg+xml')).toBe('svg')
  })

  it('falls back on the name when the type is unknown', () => {
    expect(extension('application/x-truc', 'schema.drawio')).toBe('drawio')
    expect(extension('application/x-truc', 'croquis.excalidraw')).toBe('excalidraw')
  })

  it('returns « bin » when nothing says otherwise', () => {
    expect(extension('application/x-truc')).toBe('bin')
  })
})

describe('nameOn', () => {
  it('strips accents, extension and punctuation', () => {
    expect(nameOn("Schéma d'architecture (v2).png")).toBe('schema-d-architecture-v2')
  })

  it('never returns an empty string', () => {
    expect(nameOn('!!!.png')).toBe('fichier')
  })
})

describe('attachmentPath', () => {
  it('prefixes with the timestamp, for chronological order', () => {
    expect(attachmentPath('image/png', 'Photo.PNG', [], WHEN)).toBe(
      '_fichiers/2026-10-21-09-05-30-photo.png',
    )
  })

  it('names « colle » a content with no original name', () => {
    expect(attachmentPath('image/png', undefined, [], WHEN)).toContain('-colle.png')
  })

  it('suffixes rather than overwriting', () => {
    const pris = ['_fichiers/2026-10-21-09-05-30-a.png']
    expect(attachmentPath('image/png', 'a.png', pris, WHEN)).toBe(
      '_fichiers/2026-10-21-09-05-30-a-2.png',
    )
  })
})

describe('attachmentMarkdown', () => {
  it('shows an image and links the rest', () => {
    expect(attachmentMarkdown('_fichiers/a.png', 'image/png', 'a.png')).toBe(
      '![a](_fichiers/a.png)',
    )
    expect(attachmentMarkdown('_fichiers/a.pdf', 'application/pdf', 'a.pdf')).toBe(
      '[a](_fichiers/a.pdf)',
    )
  })
})
