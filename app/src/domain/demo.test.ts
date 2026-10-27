import { describe, expect, it } from 'vitest'
import { demoVault } from './demo'
import { toEntity } from './frontmatter'
import { resume } from './agenda'
import { STEPS, review } from '../features/review/domain/review'
import type { Action, Entity, Project } from './types'

const WHEN = new Date('2026-06-15T10:00:00Z')
const horodatage = '2026-06-15'

/** Reads the demo back the way the vault does, so a broken file fails here. */
const readEntries = (locale: 'fr' | 'en' = 'fr'): Entity[] =>
  demoVault(WHEN, locale).map((f) => toEntity(f.path, f.content, horodatage))

describe('demonstration vault', () => {
  it('reads back: every file yields an entity of the type its folder announces', () => {
    for (const locale of ['fr', 'en'] as const) {
      for (const e of readEntries(locale)) {
        const dossier = e.id.split('/')[0]
        const attendu: Record<string, string> = {
          projets: 'projet',
          actions: 'action',
          reunions: 'reunion',
          decisions: 'decision',
          personnes: 'personne',
          notes: 'note',
          inbox: 'note',
        }
        expect(attendu[dossier] ?? 'note', e.id).toBe(e.type)
        expect(e.title, e.id).not.toBe('')
      }
    }
  })

  it('points only at files that exist', () => {
    for (const locale of ['fr', 'en'] as const) {
      const entites = readEntries(locale)
      const ids = new Set(entites.map((e) => e.id))
      for (const e of entites) {
        const r = e as { project?: string; meeting?: string }
        const refs = [
          r.project,
          r.meeting,
          ...(e.type === 'reunion' ? [...e.participants, ...e.projects] : []),
        ].filter((x): x is string => !!x)
        for (const ref of refs) expect(ids, `${e.id} → ${ref}`).toContain(ref)
      }
    }
  })

  /*
   * The heart of it: a demonstration whose indicators are all green
   * demonstrates nothing. Every signal the product can raise must have
   * something to raise it.
   */
  it('raises every signal on the dashboard', () => {
    // `resume` only returns non-zero signals, so the list it gives back is
    // exactly the set of indicators this vault brings to life.
    const cles = resume(readEntries(), WHEN.getTime()).map((s) => s.key)
    expect([...cles].sort()).toEqual([
      'attente',
      'aujourdhui',
      'dormants',
      'inbox',
      'retard',
      'reunions',
      'semaine',
    ])
  })

  it('fills every step of the review', () => {
    const groupes = review(readEntries(), {
      dormantThreshold: 30,
      projectLimit: 5,
      maintenant: WHEN.getTime(),
    })
    // Same reason: the review drops its empty steps.
    expect(groupes.map((g) => g.etape)).toEqual([...STEPS])
  })

  it('has something to draw a Gantt with: dated projects, and milestones', () => {
    const projets = readEntries().filter((e): e is Project => e.type === 'projet')
    const dates = projets.filter((p) => p.start && p.due)
    expect(dates.length).toBeGreaterThanOrEqual(3)
    expect(projets.some((p) => p.milestones.length >= 3)).toBe(true)
    expect(projets.some((p) => p.milestones.some((jalon) => jalon.reached))).toBe(true)
  })

  it('covers every action status, recurrence and waiting included', () => {
    const actions = readEntries().filter((e): e is Action => e.type === 'action')
    const statuts = new Set(actions.map((a) => a.status))
    expect([...statuts].sort()).toEqual(['a-faire', 'en-attente', 'en-cours', 'fait'])
    expect(actions.some((a) => a.recurrence)).toBe(true)
    expect(actions.filter((a) => a.attendDe).length).toBeGreaterThanOrEqual(2)
    expect(actions.some((a) => !a.due)).toBe(true)
  })

  it('calls itself a demonstration vault in its very first file', () => {
    for (const locale of ['fr', 'en'] as const) {
      const fichiers = demoVault(WHEN, locale)
      expect(fichiers[0].path).toBe('LISEZ-MOI.md')
      expect(fichiers[0].content.toLowerCase()).toMatch(/démonstration|demonstration/)
    }
  })

  /*
   * Dates are relative: a vault created next year must show the same mess.
   * A hard-coded date would show up here, and nowhere else.
   */
  it('shifts all of its dates with the creation date', () => {
    const a = demoVault(new Date('2026-06-15T10:00:00Z'))
    const b = demoVault(new Date('2027-01-20T10:00:00Z'))
    expect(a.map((f) => f.path)).toEqual(b.map((f) => f.path))
    const datesDe = (f: { content: string }) =>
      f.content.match(/\d{4}-\d{2}-\d{2}/g) ?? []
    for (const [i, f] of a.entries()) {
      const da = datesDe(f)
      const db = datesDe(b[i])
      expect(db.length, f.path).toBe(da.length)
      for (const [k, d] of da.entries()) expect(db[k], `${f.path}[${k}]`).not.toBe(d)
    }
  })

  it('writes only Markdown files, with no absolute path and no climbing out', () => {
    for (const f of demoVault(WHEN)) {
      expect(f.path).toMatch(/^[a-z0-9_\-/]+\.md$/i)
      expect(f.path).not.toContain('..')
    }
  })
})
