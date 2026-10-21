import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { TYPES, type Entity, type EntityType } from './types'

const DELIMITEUR = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/

const WIKILINK = /\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g

/** Extrait les cibles des wikilinks `[[cible]]`, `[[cible|alias]]`, `[[cible#ancre]]`. */
export function extraireLiens(markdown: string): string[] {
  const vus = new Set<string>()
  for (const m of markdown.matchAll(WIKILINK)) {
    const cible = m[1].trim()
    if (cible) vus.add(cible)
  }
  return [...vus]
}

export interface FichierDecoupe {
  donnees: Record<string, unknown>
  content: string
}

/** Sépare le frontmatter YAML du corps Markdown. Un fichier sans frontmatter est valide. */
export function decouper(brut: string): FichierDecoupe {
  const m = brut.match(DELIMITEUR)
  if (!m) return { donnees: {}, content: brut }
  const donnees = parseYaml(m[1]) ?? {}
  return {
    donnees: typeof donnees === 'object' ? (donnees as Record<string, unknown>) : {},
    content: brut.slice(m[0].length),
  }
}

/** Recompose un fichier. Un frontmatter vide n'est pas écrit. */
export function recomposer(donnees: Record<string, unknown>, contenu: string): string {
  const propres = Object.fromEntries(
    Object.entries(donnees).filter(([, v]) => v !== undefined && v !== null),
  )
  if (Object.keys(propres).length === 0) return contenu
  return `---\n${stringifyYaml(propres).trimEnd()}\n---\n${contenu}`
}

const tableau = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []

/**
 * Construit une entité typée depuis un fichier du coffre.
 *
 * Le type est lu dans le frontmatter. Un fichier sans champ `type` est traité
 * comme une note libre : c'est ce qui permet d'ouvrir un coffre Obsidian
 * existant sans rien y modifier.
 */
export function versEntite(id: string, brut: string, horodatage: string): Entite {
  const { donnees, contenu } = decouper(brut)
  const brutType = String(donnees.type ?? 'note')
  const type: TypeEntite = (TYPES as readonly string[]).includes(brutType)
    ? (brutType as TypeEntite)
    : 'note'

  const base = {
    id,
    titre: String(donnees.titre ?? nomDeFichier(id)),
    cree: String(donnees.cree ?? horodatage),
    modifie: String(donnees.modifie ?? horodatage),
    contenu,
    liens: extraireLiens(contenu),
    tags: tableau(donnees.tags),
    contexte: donnees.contexte ? String(donnees.contexte).trim() || undefined : undefined,
  }

  switch (type) {
    case 'project':
      return {
        ...base,
        type,
        statut: (donnees.statut as never) ?? 'actif',
        debut: donnees.debut ? String(donnees.debut) : undefined,
        echeance: donnees.echeance ? String(donnees.echeance) : undefined,
        jalons: Array.isArray(donnees.jalons) ? (donnees.jalons as never) : [],
        depot: donnees.depot ? String(donnees.depot) : undefined,
      }
    case 'action':
      return {
        ...base,
        type,
        statut: (donnees.statut as never) ?? 'a-faire',
        projet: donnees.projet ? String(donnees.projet) : undefined,
        debut: donnees.debut ? String(donnees.debut) : undefined,
        echeance: donnees.echeance ? String(donnees.echeance) : undefined,
        origine: (donnees.origine as never) ?? 'manuel',
        reunion: donnees.reunion ? String(donnees.reunion) : undefined,
      }
    case 'meeting':
      return {
        ...base,
        type,
        date: String(donnees.date ?? base.cree),
        participants: tableau(donnees.participants),
        projets: tableau(donnees.projets),
        audio: donnees.audio ? String(donnees.audio) : undefined,
        transcrit: donnees.transcrit ? String(donnees.transcrit) : undefined,
        compteRendu: donnees.compteRendu ? String(donnees.compteRendu) : undefined,
      }
    case 'decision':
      return {
        ...base,
        type,
        date: String(donnees.date ?? base.cree),
        projet: donnees.projet ? String(donnees.projet) : undefined,
        reunion: donnees.reunion ? String(donnees.reunion) : undefined,
        contexte: String(donnees.contexte ?? ''),
        choix: String(donnees.choix ?? ''),
        consequences: String(donnees.consequences ?? ''),
      }
    case 'personne':
      return { ...base, type, email: donnees.email ? String(donnees.email) : undefined }
    default:
      return { ...base, type: 'note', projet: donnees.projet ? String(donnees.projet) : undefined }
  }
}

/** Sérialise une entité vers le format fichier. `contenu` et champs dérivés exclus. */
export function versFichier(e: Entite): string {
  const { id: _id, contenu, liens: _liens, ...reste } = e
  return recomposer(reste as Record<string, unknown>, contenu)
}

const nomDeFichier = (chemin: string): string =>
  chemin.split('/').pop()?.replace(/\.md$/i, '') ?? chemin
