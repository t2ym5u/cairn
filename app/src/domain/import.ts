/**
 * Reading an existing vault, and proposing what to make of it.
 *
 * Since ADR-0014 dropped Obsidian, opening an existing vault is a **migration**
 * rather than a convenience — and the hard part is not the files. The files are
 * already Markdown; Cairn opens them as they are. The hard part is that they
 * are **untyped**: every one of them arrives as a plain `note`, which means a
 * wall of orphans and indicators that say nothing.
 *
 * So this module reads the shape of what is there and **proposes** types. It
 * proposes and never applies: guessing wrong on someone's four years of notes
 * is not a mistake one can walk back from the interface, and a migration that
 * surprises you is a migration you undo by deleting the application.
 */
import { split } from './frontmatter'

export interface NoteBrute {
  /** Path relative to the vault root. */
  id: string
  contenu: string
}

export interface Releve {
  total: number
  /** Already carrying a `type:` — typically written by Cairn before. */
  deja: number
  /** With unchecked task boxes: the strongest signal of a project. */
  avecTaches: number
  /** Top-level folders, with their note counts, biggest first. */
  dossiers: { nom: string; notes: number }[]
  /** Tags found, most frequent first. */
  tags: { tag: string; nombre: number }[]
}

const TACHE = /^\s*(?:[-*+]|\d+[.)])\s+\[ \]/m
const COMPTE_TACHES = /^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]/gm
const TAG_INLINE = /(?:^|\s)#([\w-]{2,})/g

const dossierDe = (id: string): string => (id.includes('/') ? id.split('/')[0] : '')

/** Reads the vault without changing anything. */
export function relever(notes: NoteBrute[]): Releve {
  const dossiers = new Map<string, number>()
  const tags = new Map<string, number>()
  let deja = 0
  let avecTaches = 0

  for (const n of notes) {
    const { data, content } = split(n.contenu)
    if (data.type) deja++
    if (TACHE.test(content)) avecTaches++

    const d = dossierDe(n.id)
    if (d) dossiers.set(d, (dossiers.get(d) ?? 0) + 1)

    const vus = new Set<string>()
    for (const t of Array.isArray(data.tags) ? data.tags : []) vus.add(String(t))
    for (const m of content.matchAll(TAG_INLINE)) vus.add(m[1])
    for (const t of vus) tags.set(t, (tags.get(t) ?? 0) + 1)
  }

  const trier = <T>(m: Map<string, number>, cle: (k: string, v: number) => T): T[] =>
    [...m]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
      .map(([k, v]) => cle(k, v))

  return {
    total: notes.length,
    deja,
    avecTaches,
    dossiers: trier(dossiers, (nom, notes_) => ({ nom, notes: notes_ })),
    tags: trier(tags, (tag, nombre) => ({ tag, nombre })),
  }
}

export type TypePropose = 'projet' | 'reunion'

export interface Proposition {
  id: string
  type: TypePropose
  /** Why, as a translation key. The reason is what makes the proposal judgeable. */
  motif: string
  /** Supporting figure, when there is one. */
  nombre?: number
}

/** Folder names that have meant « project » long before this application. */
const DOSSIERS_PROJET = ['projets', 'projects', 'project', 'projet']
const DOSSIERS_REUNION = [
  'reunions',
  'réunions',
  'meetings',
  'meeting',
  'cr',
  'comptes-rendus',
]

/** A date at the head of a file name: `2026-03-10-point-hebdo.md`. */
const NOM_DATE = /(?:^|\/)(\d{4}-\d{2}-\d{2})[-_ ]/

/**
 * What the vault's shape suggests.
 *
 * Three signals, and deliberately no more. A cleverer guesser would be right
 * more often and wrong less visibly — and a wrong proposal one cannot see the
 * reason for is one nobody can judge. Every proposal here states why.
 *
 * Notes that already carry a type are never proposed: they have been settled.
 */
export function proposer(notes: NoteBrute[], seuilTaches = 3): Proposition[] {
  const out: Proposition[] = []

  for (const n of notes) {
    const { data, content } = split(n.contenu)
    if (data.type) continue

    const dossier = dossierDe(n.id).toLowerCase()

    if (DOSSIERS_REUNION.includes(dossier) || NOM_DATE.test(n.id)) {
      out.push({ id: n.id, type: 'reunion', motif: 'import.motif.reunion' })
      continue
    }

    if (DOSSIERS_PROJET.includes(dossier)) {
      out.push({ id: n.id, type: 'projet', motif: 'import.motif.dossier' })
      continue
    }

    const taches = [...content.matchAll(COMPTE_TACHES)].length
    if (taches >= seuilTaches) {
      out.push({
        id: n.id,
        type: 'projet',
        motif: 'import.motif.taches',
        nombre: taches,
      })
    }
  }

  return out
}

/**
 * A project limit that does not insult the vault it lands on.
 *
 * Five is the recommendation, but a vault arriving with forty candidates would
 * be refused forty times over before anything could be done. So the limit
 * starts at what is there, and the review is what brings it down — the limit
 * is a discipline to adopt, not a punishment for the past.
 */
export const limiteDeDepart = (candidats: number, recommande = 5): number =>
  Math.max(recommande, Math.min(candidats, 50))
