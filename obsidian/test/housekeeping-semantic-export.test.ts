import { describe, expect, it } from 'vitest'
import { buildExport, newEntity, toDocx } from '../src/core'
import { orphanAttachments } from '../src/housekeeping'
import { vaultKey } from '../src/node/datadir'
import { decode, encode } from '../src/semantic'

describe('orphanAttachments', () => {
  const files = [
    'notes/a.md',
    'pieces/schema.png',
    'pieces/vieux.pdf',
    '_audio/2026-10-21.m4a',
    'reunions/enregistrement.m4a',
    '_exports/rapport.docx',
    'tableau-de-bord.base',
  ]
  const links = { 'notes/a.md': { 'pieces/schema.png': 1 } }

  it('lists what no note links to', () => {
    expect(orphanAttachments(files, links, [])).toEqual([
      'pieces/vieux.pdf',
      'reunions/enregistrement.m4a',
    ])
  })

  it('keeps a meeting recording held by its audio field', () => {
    expect(orphanAttachments(files, links, ['reunions/enregistrement.m4a'])).toEqual([
      'pieces/vieux.pdf',
    ])
  })
})

describe('vectors', () => {
  it('survive the trip through base64 exactly', () => {
    const v = Float32Array.from([0.1, -2.5, 3e-8, 42])
    expect(Array.from(decode(encode(v)))).toEqual(Array.from(v))
  })
})

describe('vaultKey', () => {
  it('is readable and tells two vaults of one name apart', () => {
    const a = vaultKey('/Users/x/notes/perso')
    expect(a).toMatch(/^perso-[0-9a-f]{8}$/)
    expect(vaultKey('/Users/y/perso')).not.toBe(a)
  })
})

describe('export', () => {
  it('writes a real .docx from several notes', async () => {
    const notes = [
      {
        ...newEntity('projet', 'Refonte', []),
        content: '## Contexte\n\nUn **sujet**, voir [[cadrage]].\n',
      },
      { ...newEntity('action', 'Écrire le devis', []), content: '- une\n- deux\n' },
    ]
    const doc = buildExport(notes, {
      titre: 'Point',
      locale: 'fr',
      groupBy: true,
      selection: '2 notes',
    })
    const bytes = await toDocx(doc)
    // A .docx is a ZIP archive: it starts with « PK ».
    expect(String.fromCharCode(bytes[0], bytes[1])).toBe('PK')
    expect(bytes.length).toBeGreaterThan(2000)
  })
})
