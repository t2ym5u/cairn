/**
 * Assembling a set of notes into one document.
 *
 * The part both formats share, and the only part worth testing: **what goes
 * in, in which order, with which headings**. PDF and DOCX then differ only in
 * how they draw it.
 *
 * One decision shapes everything else: an export is a **snapshot**, not a
 * view. It carries the date it was made and the query it came from, because a
 * document handed to someone else outlives the vault state that produced it —
 * and a reader who cannot tell when it was true will assume it still is.
 */
import { formaterDate, type Locale } from '../../../domain/i18n'
import type { Entity } from '../../../domain/types'

export interface SectionExport {
  /** Heading level, 1 for a note's title. */
  niveau: number
  titre: string
  /** Markdown body, already resolved. Empty for a pure heading. */
  corps: string
  /** Vault identifier, for the table of contents and for links. */
  id?: string
}

export interface DocumentExport {
  titre: string
  /** One line under the title: when, and from what. */
  provenance: string
  sections: SectionExport[]
}

/** Groups notes by type, in the order the product thinks about them. */
const ORDRE: string[] = ['projet', 'action', 'reunion', 'decision', 'note', 'personne']

export interface OptionsExport {
  titre: string
  locale: Locale
  /** Group by entity type and insert a heading per group. */
  grouper?: boolean
  maintenant?: Date
  /** Human description of what was selected. */
  selection?: string
}

/**
 * Builds the document.
 *
 * Notes are taken **in the order given**: the caller has already sorted them,
 * and re-sorting here would quietly override a deliberate choice — exporting
 * a Gantt's rows in Gantt order, say.
 */
export function construire(notes: Entity[], o: OptionsExport): DocumentExport {
  const maintenant = o.maintenant ?? new Date()
  const jour = formaterDate(maintenant.toISOString(), o.locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const sections: SectionExport[] = []

  if (o.grouper) {
    const par = new Map<string, Entity[]>()
    for (const n of notes) par.set(n.type, [...(par.get(n.type) ?? []), n])
    const types = [...par.keys()].sort(
      (a, b) => ORDRE.indexOf(a) - ORDRE.indexOf(b) || a.localeCompare(b),
    )
    for (const type of types) {
      sections.push({ niveau: 1, titre: type, corps: '' })
      for (const n of par.get(type)!) {
        sections.push({ niveau: 2, titre: n.title, corps: n.content, id: n.id })
      }
    }
  } else {
    for (const n of notes) {
      sections.push({ niveau: 1, titre: n.title, corps: n.content, id: n.id })
    }
  }

  return {
    titre: o.titre,
    provenance: o.selection ? `${jour} — ${o.selection}` : jour,
    sections,
  }
}

/** Entries of the table of contents. Absent below two notes: it would be noise. */
export function sommaire(doc: DocumentExport): SectionExport[] {
  const avecCorps = doc.sections.filter((s) => s.id)
  return avecCorps.length >= 2 ? doc.sections : []
}

/**
 * A file name that survives every filesystem.
 *
 * Accents stripped, spaces hyphenated, length capped — a title is written for
 * a human, a file name has to go through macOS, Git and an email attachment.
 */
export function nomDeFichier(titre: string, extension: string): string {
  const sans = titre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 60)
  return `${sans || 'export'}.${extension}`
}
