import { describe, expect, it } from 'vitest'
import permissions from '../../src-tauri/capabilities/default.json'
import { DEFAULTS } from '../domain/settings'
import { toEntity } from '../domain/frontmatter'
import type { Entity, Meeting } from '../domain/types'
import { FEATURES } from './index'
import { enabled, noteContributions, type NoteContext } from './types'

const reunion = (audio?: string): Meeting =>
  toEntity(
    'r.md',
    `---\ntype: reunion\n${audio ? `audio: ${audio}\n` : ''}---\n`,
    '2026-01-01',
  ) as Meeting

const contexte = (over: Partial<NoteContext> = {}): NoteContext => ({
  entity: reunion('_audio/a.webm'),
  entities: [],
  mode: 'apercu',
  settings: DEFAULTS,
  platform: {} as never,
  transcription: '',
  evenements: {},
  ...over,
})

describe('the registry', () => {
  it('has no two features with the same id', () => {
    const ids = FEATURES.map((f) => f.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('declares only settings that exist', () => {
    for (const f of FEATURES) {
      if (f.reglage) expect(DEFAULTS).toHaveProperty(f.reglage)
    }
  })

  /**
   * The guard that gives the `permissions` list its value.
   *
   * A feature declaring a permission that is not granted lies about what it
   * requires; writing it without checking would be documentation, not a
   * declaration.
   */
  it('declares only permissions that are actually granted', () => {
    const accordees = new Set(
      permissions.permissions.map((p) => (typeof p === 'string' ? p : p.identifier)),
    )
    for (const f of FEATURES) {
      for (const p of f.permissions ?? []) {
        expect({ [f.id]: p, accordee: accordees.has(p) }).toEqual({
          [f.id]: p,
          accordee: true,
        })
      }
    }
  })
})

describe('enabled', () => {
  it('a feature with no setting is always on', () => {
    const calendrier = FEATURES.find((f) => f.id === 'calendar')!
    expect(enabled(calendrier, DEFAULTS)).toBe(true)
  })

  it('follows the setting when there is one', () => {
    const t = FEATURES.find((f) => f.id === 'transcription')!
    expect(enabled(t, DEFAULTS)).toBe(true)
    expect(enabled(t, { ...DEFAULTS, transcription: false })).toBe(false)
  })
})

describe('noteContributions', () => {
  it('shows transcription only on a meeting with audio, in preview', () => {
    const ids = (c: NoteContext) => noteContributions(FEATURES, c).map((a) => a.id)

    expect(ids(contexte())).toContain('transcription')
    expect(ids(contexte({ mode: 'edition' }))).not.toContain('transcription')
    expect(ids(contexte({ entity: reunion() }))).not.toContain('transcription')
    expect(
      ids(contexte({ entity: toEntity('n.md', '', '2026-01-01') as Entity })),
    ).not.toContain('transcription')
  })

  it('shows extraction only once the transcription is written', () => {
    const sans = noteContributions(FEATURES, contexte()).map((a) => a.id)
    const avec = noteContributions(FEATURES, contexte({ transcription: 'du texte' })).map(
      (a) => a.id,
    )
    expect(sans).not.toContain('extraction')
    expect(avec).toContain('extraction')
  })

  /**
   * The relative order, not the exact list: freezing the list breaks the test
   * on every feature added, while saying nothing about what matters here.
   */
  it('honours the registry order: transcribe before extracting', () => {
    const ids = noteContributions(FEATURES, contexte({ transcription: 'du texte' })).map(
      (a) => a.id,
    )
    expect(ids.indexOf('transcription')).toBeLessThan(ids.indexOf('extraction'))
    expect(ids.indexOf('transcription')).toBeGreaterThanOrEqual(0)
  })

  it('removes what is switched off in the settings', () => {
    const ids = noteContributions(
      FEATURES,
      contexte({ settings: { ...DEFAULTS, transcription: false } }),
    ).map((a) => a.id)
    expect(ids).not.toContain('transcription')
  })

  it('joins the host’s handlers to the component’s props', () => {
    const onTranscribed = () => {}
    const apports = noteContributions(
      FEATURES,
      contexte({ evenements: { onTranscribed } }),
    )
    const a = apports.find((x) => x.id === 'transcription')!
    expect(a.props.onTranscribed).toBe(onTranscribed)
    expect(a.props.meeting).toBeDefined()
  })
})
