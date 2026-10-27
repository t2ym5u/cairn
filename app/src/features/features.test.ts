import { describe, expect, it } from 'vitest'
import permissions from '../../src-tauri/capabilities/default.json'
import { DEFAUTS } from '../domain/settings'
import { versEntite } from '../domain/frontmatter'
import type { Entity, Meeting } from '../domain/types'
import { FONCTIONNALITES } from './index'
import { activee, apportsNote, type ContexteNote } from './types'

const reunion = (audio?: string): Meeting =>
  versEntite(
    'r.md',
    `---\ntype: reunion\n${audio ? `audio: ${audio}\n` : ''}---\n`,
    '2026-01-01',
  ) as Meeting

const contexte = (over: Partial<ContexteNote> = {}): ContexteNote => ({
  entity: reunion('_audio/a.webm'),
  entities: [],
  mode: 'apercu',
  settings: DEFAUTS,
  platform: {} as never,
  transcription: '',
  evenements: {},
  ...over,
})

describe('le registre', () => {
  it('n’a pas deux fonctionnalités du même identifiant', () => {
    const ids = FONCTIONNALITES.map((f) => f.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('ne déclare que des réglages qui existent', () => {
    for (const f of FONCTIONNALITES) {
      if (f.reglage) expect(DEFAUTS).toHaveProperty(f.reglage)
    }
  })

  /**
   * Le garde-fou qui donne sa valeur à la liste `permissions`.
   *
   * Une fonctionnalité qui déclare une permission non accordée ment sur ce
   * qu'elle exige ; l'écrire sans le vérifier serait de la documentation, pas
   * une déclaration.
   */
  it('ne déclare que des permissions réellement accordées', () => {
    const accordees = new Set(
      permissions.permissions.map((p) => (typeof p === 'string' ? p : p.identifier)),
    )
    for (const f of FONCTIONNALITES) {
      for (const p of f.permissions ?? []) {
        expect({ [f.id]: p, accordee: accordees.has(p) }).toEqual({
          [f.id]: p,
          accordee: true,
        })
      }
    }
  })
})

describe('activee', () => {
  it('une fonctionnalité sans réglage est toujours active', () => {
    const calendrier = FONCTIONNALITES.find((f) => f.id === 'calendar')!
    expect(activee(calendrier, DEFAUTS)).toBe(true)
  })

  it('suit le réglage quand il y en a un', () => {
    const t = FONCTIONNALITES.find((f) => f.id === 'transcription')!
    expect(activee(t, DEFAUTS)).toBe(true)
    expect(activee(t, { ...DEFAUTS, transcription: false })).toBe(false)
  })
})

describe('apportsNote', () => {
  it('n’affiche la transcription que sur une réunion avec audio, en aperçu', () => {
    const ids = (c: ContexteNote) => apportsNote(FONCTIONNALITES, c).map((a) => a.id)

    expect(ids(contexte())).toContain('transcription')
    expect(ids(contexte({ mode: 'edition' }))).not.toContain('transcription')
    expect(ids(contexte({ entity: reunion() }))).not.toContain('transcription')
    expect(
      ids(contexte({ entity: versEntite('n.md', '', '2026-01-01') as Entity })),
    ).not.toContain('transcription')
  })

  it('n’affiche l’extraction qu’une fois la transcription écrite', () => {
    const sans = apportsNote(FONCTIONNALITES, contexte()).map((a) => a.id)
    const avec = apportsNote(
      FONCTIONNALITES,
      contexte({ transcription: 'du texte' }),
    ).map((a) => a.id)
    expect(sans).not.toContain('extraction')
    expect(avec).toContain('extraction')
  })

  /**
   * L'ordre relatif, pas la liste exacte : figer la liste casse le test à
   * chaque fonctionnalité ajoutée, sans rien dire de ce qui compte ici.
   */
  it('respecte l’ordre du registre : transcrire avant d’extraire', () => {
    const ids = apportsNote(FONCTIONNALITES, contexte({ transcription: 'du texte' })).map(
      (a) => a.id,
    )
    expect(ids.indexOf('transcription')).toBeLessThan(ids.indexOf('extraction'))
    expect(ids.indexOf('transcription')).toBeGreaterThanOrEqual(0)
  })

  it('retire ce qui est désactivé dans les réglages', () => {
    const ids = apportsNote(
      FONCTIONNALITES,
      contexte({ settings: { ...DEFAUTS, transcription: false } }),
    ).map((a) => a.id)
    expect(ids).not.toContain('transcription')
  })

  it('joint les gestionnaires du host aux props du composant', () => {
    const onTranscribed = () => {}
    const apports = apportsNote(
      FONCTIONNALITES,
      contexte({ evenements: { onTranscribed } }),
    )
    const a = apports.find((x) => x.id === 'transcription')!
    expect(a.props.onTranscribed).toBe(onTranscribed)
    expect(a.props.meeting).toBeDefined()
  })
})
