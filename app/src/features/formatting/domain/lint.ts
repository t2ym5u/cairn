/**
 * What is worth telling the author about a note — without touching it.
 *
 * The split from `format.ts` is the point: formatting fixes what has one
 * obvious right answer, linting reports what only the author can decide. A
 * dangling wikilink may mean « I have not written that note yet » as easily as
 * « I made a typo », and a tool that resolved it alone would be wrong half the
 * time.
 *
 * Diagnostics carry a **translation key**, never a sentence: the domain learns
 * no language (ADR-0012).
 */
import { extractLinks } from '../../../domain/frontmatter'

export type Severity = 'alerte' | 'information'

export interface Diagnostic {
  /** 0-based line in the note, or `null` when it concerns the note as a whole. */
  ligne: number | null
  gravite: Severity
  /** `formatting.lint.<rule>`, resolved by the interface. */
  cle: string
  params: Record<string, string | number>
}

const CODE_FENCE = /^\s{0,3}(`{3,}|~{3,})/
const TITRE = /^(#{1,6})\s+(.*)$/
const TACHE_VIDE = /^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s*$/
const WIKILINK = /\[\[([^\]|#\n]+)(?:[#|][^\]\n]*)?\]\]/g

const DELIMITEUR_YAML = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/

/** Normalises a link target the way the vault stores identifiers. */
const cible = (lien: string) => lien.trim().replace(/\.md$/i, '')

export interface ContexteLint {
  /** Identifiers that exist in the vault, with or without `.md`. */
  existants: Set<string>
}

/**
 * Walks a note and reports.
 *
 * Fenced blocks are skipped entirely: a `[[…]]` in a code sample is an
 * example, not a link, and reporting it would train the author to ignore the
 * list — which is how a linter dies.
 */
export function analyser(markdown: string, ctx: ContexteLint): Diagnostic[] {
  const out: Diagnostic[] = []
  const corps = markdown.replace(DELIMITEUR_YAML, (m) =>
    '\n'.repeat(m.split('\n').length - 1),
  )
  const lignes = corps.split('\n')

  let cloture: string | null = null
  let dernierNiveau = 0
  const titresVus = new Map<string, number>()

  lignes.forEach((ligne, i) => {
    const f = ligne.match(CODE_FENCE)
    if (f) {
      if (cloture === null) cloture = f[1][0]
      else if (f[1][0] === cloture) cloture = null
      return
    }
    if (cloture !== null) return

    const t = ligne.match(TITRE)
    if (t) {
      const niveau = t[1].length
      const texte = t[2].trim().toLowerCase()

      // A level skipped breaks the outline — and the table of contents any
      // reader builds in their head.
      if (dernierNiveau && niveau > dernierNiveau + 1) {
        out.push({
          ligne: i,
          gravite: 'information',
          cle: 'formatting.lint.niveauSaute',
          params: { de: dernierNiveau, a: niveau },
        })
      }
      dernierNiveau = niveau

      // Two identical headings make two identical anchors: a link to either
      // lands on the first, always.
      if (texte && titresVus.has(texte)) {
        out.push({
          ligne: i,
          gravite: 'information',
          cle: 'formatting.lint.titreEnDouble',
          params: { titre: t[2].trim(), ligne: titresVus.get(texte)! + 1 },
        })
      } else if (texte) {
        titresVus.set(texte, i)
      }
      return
    }

    if (TACHE_VIDE.test(ligne)) {
      out.push({
        ligne: i,
        gravite: 'information',
        cle: 'formatting.lint.tacheVide',
        params: {},
      })
    }

    for (const m of ligne.matchAll(WIKILINK)) {
      const c = cible(m[1])
      if (!c) {
        out.push({
          ligne: i,
          gravite: 'alerte',
          cle: 'formatting.lint.lienVide',
          params: {},
        })
      } else if (!ctx.existants.has(c)) {
        out.push({
          ligne: i,
          gravite: 'alerte',
          cle: 'formatting.lint.lienMort',
          params: { cible: c },
        })
      }
    }
  })

  return out
}

/** Builds the set a lint pass compares against, both spellings accepted. */
export function identifiants(ids: string[]): Set<string> {
  const out = new Set<string>()
  for (const id of ids) {
    out.add(id)
    out.add(id.replace(/\.md$/i, ''))
  }
  return out
}

/** Targets a note points at that do not exist. Used by the vault-wide report. */
export const liensMorts = (markdown: string, existants: Set<string>): string[] =>
  extractLinks(markdown)
    .map(cible)
    .filter((c) => c && !existants.has(c))
