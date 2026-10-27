import { describe, expect, it } from 'vitest'
import { coffreDemo } from './demo'
import { versEntite } from './frontmatter'
import { resume } from './agenda'
import { ETAPES, revue } from '../features/review/domain/review'
import type { Action, Entity, Project } from './types'

const QUAND = new Date('2026-06-15T10:00:00Z')
const horodatage = '2026-06-15'

/** Reads the demo back the way the vault does, so a broken file fails here. */
const lire = (locale: 'fr' | 'en' = 'fr'): Entity[] =>
  coffreDemo(QUAND, locale).map((f) => versEntite(f.path, f.content, horodatage))

describe('coffre de démonstration', () => {
  it('se relit : chaque fichier donne une entité du type annoncé par son dossier', () => {
    for (const locale of ['fr', 'en'] as const) {
      for (const e of lire(locale)) {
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

  it('les références pointent sur des fichiers qui existent', () => {
    for (const locale of ['fr', 'en'] as const) {
      const entites = lire(locale)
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
   * Le cœur du sujet : une démonstration dont tous les indicateurs sont au
   * vert ne démontre rien. Chaque signal que le produit sait lever doit avoir
   * de quoi se lever.
   */
  it('lève tous les signaux du tableau de bord', () => {
    // `resume` ne rend que les signaux non nuls : la liste rendue est donc
    // exactement celle des indicateurs que la démonstration fait vivre.
    const cles = resume(lire(), QUAND.getTime()).map((s) => s.key)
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

  it('remplit toutes les étapes de la revue', () => {
    const groupes = revue(lire(), {
      seuilDormant: 30,
      limiteProjets: 5,
      maintenant: QUAND.getTime(),
    })
    // Même raison : la revue laisse tomber les étapes vides.
    expect(groupes.map((g) => g.etape)).toEqual([...ETAPES])
  })

  it('a de quoi dessiner un Gantt : des projets datés, avec jalons', () => {
    const projets = lire().filter((e): e is Project => e.type === 'projet')
    const dates = projets.filter((p) => p.start && p.due)
    expect(dates.length).toBeGreaterThanOrEqual(3)
    expect(projets.some((p) => p.milestones.length >= 3)).toBe(true)
    expect(projets.some((p) => p.milestones.some((jalon) => jalon.reached))).toBe(true)
  })

  it('couvre tous les statuts d’action, récurrence et attente comprises', () => {
    const actions = lire().filter((e): e is Action => e.type === 'action')
    const statuts = new Set(actions.map((a) => a.status))
    expect([...statuts].sort()).toEqual(['a-faire', 'en-attente', 'en-cours', 'fait'])
    expect(actions.some((a) => a.recurrence)).toBe(true)
    expect(actions.filter((a) => a.attendDe).length).toBeGreaterThanOrEqual(2)
    expect(actions.some((a) => !a.due)).toBe(true)
  })

  it('se dit coffre de démonstration dès son premier fichier', () => {
    for (const locale of ['fr', 'en'] as const) {
      const fichiers = coffreDemo(QUAND, locale)
      expect(fichiers[0].path).toBe('LISEZ-MOI.md')
      expect(fichiers[0].content.toLowerCase()).toMatch(/démonstration|demonstration/)
    }
  })

  /*
   * Les dates sont relatives : un coffre créé l'an prochain doit montrer le
   * même désordre. Une date en dur se verrait ici, et nulle part ailleurs.
   */
  it('décale toutes ses dates avec la date de création', () => {
    const a = coffreDemo(new Date('2026-06-15T10:00:00Z'))
    const b = coffreDemo(new Date('2027-01-20T10:00:00Z'))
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

  it('ne s’écrit que dans des fichiers Markdown, sans chemin absolu ni remontée', () => {
    for (const f of coffreDemo(QUAND)) {
      expect(f.path).toMatch(/^[a-z0-9_\-/]+\.md$/i)
      expect(f.path).not.toContain('..')
    }
  })
})
