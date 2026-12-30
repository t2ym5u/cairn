import { describe, expect, it } from 'vitest'
import changelog from '../../../CHANGELOG.md?raw'
import cargo from '../../src-tauri/Cargo.toml?raw'
import tauri from '../../src-tauri/tauri.conf.json?raw'
import pkg from '../../package.json?raw'
import {
  compareVersions,
  newSince,
  parseChangelog,
  shouldAnnounce,
  type Release,
} from './changelog'

const LOG = `# Journal des versions

Préambule, pour qui lit le dépôt.

## [Non publié]

- en cours

## [0.2.0] — 2026-11-02

### Ajouté

- deux

## [0.1.1] — 2026-10-30

## [0.1.0] — 2026-10-29

- un

[0.1.0]: https://example.org/v0.1.0
`

describe('reading the log', () => {
  const r = parseChangelog(LOG)

  it('splits it into sections, newest first, preamble left out', () => {
    expect(r.map((x) => [x.version, x.date])).toEqual([
      [null, null],
      ['0.2.0', '2026-11-02'],
      ['0.1.1', '2026-10-30'],
      ['0.1.0', '2026-10-29'],
    ])
    expect(r[1].body).toBe('### Ajouté\n\n- deux')
  })

  it('leaves the link references at the foot to no section', () => {
    expect(r[3].body).toBe('- un')
  })
})

describe('comparing versions', () => {
  it('compares numbers, not text', () => {
    expect(compareVersions('0.10.0', '0.9.3')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0)
  })
})

describe('what to announce', () => {
  const r = parseChangelog(LOG)
  const versions = (rs: Release[]) => rs.map((x) => x.version)

  it('is what came after the last one seen, up to the one running', () => {
    expect(versions(newSince(r, '0.1.0', '0.2.0'))).toEqual(['0.2.0', '0.1.1'])
    expect(versions(newSince(r, '0.1.0', '0.1.1'))).toEqual(['0.1.1'])
  })

  it('is everything, for whoever never saw it', () => {
    expect(versions(newSince(r, '', '0.2.0'))).toEqual(['0.2.0', '0.1.1', '0.1.0'])
  })

  it('opens once per version, and not for an empty release', () => {
    expect(shouldAnnounce(r, '0.1.0', '0.2.0')).toBe(true)
    expect(shouldAnnounce(r, '0.2.0', '0.2.0')).toBe(false)
    // 0.1.1 says nothing: no reason to interrupt.
    expect(shouldAnnounce(r, '0.1.0', '0.1.1')).toBe(false)
  })
})

/**
 * The release itself. Three files carry the version and nothing ties them but
 * `outils/version.mjs`; a hand edit to one of them would ship an application
 * whose « About » says one number and whose window says another.
 */
describe('the release', () => {
  const version = (JSON.parse(pkg) as { version: string }).version
  const releases = parseChangelog(changelog)
  const published = releases.filter((r) => r.version !== null)

  it('has one version number, in all three files', () => {
    expect((JSON.parse(tauri) as { version: string }).version).toBe(version)
    expect(/^\[package\][^[]*?^version\s*=\s*"([^"]+)"/m.exec(cargo)?.[1]).toBe(version)
  })

  it('keeps an unreleased section on top, for what comes next', () => {
    expect(releases[0]?.version).toBeNull()
  })

  it('dates each release, and lists them newest first', () => {
    for (const r of published) expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const order = published.map((r) => r.version as string)
    expect(order).toEqual([...order].sort((a, b) => compareVersions(b, a)))
  })

  it('has a section for the version that runs, once one is published', () => {
    if (!published.length) return
    expect(published.some((r) => r.version === version)).toBe(true)
  })
})
