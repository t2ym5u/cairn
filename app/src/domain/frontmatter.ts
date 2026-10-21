import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { TYPES, type Entity, type EntityType } from './types'

/**
 * Frontière entre le disque et le code.
 *
 * **Le coffre parle français, le code parle anglais.** Les clés du frontmatter
 * sont ce que l'utilisateur tape et ce qu'Obsidian affiche : les traduire
 * casserait chaque note existante et la compatibilité promise par l'ADR-0001.
 *
 * Toute la traduction tient dans ce fichier. Un champ ajouté ailleurs sans
 * entrée ici serait écrit en anglais dans le coffre — d'où le test qui vérifie
 * qu'un aller-retour ne change aucune clé.
 */

const DELIMITEUR = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/
const WIKILINK = /\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g

/** Champ du code → clé du frontmatter. Les absents gardent leur nom. */
const VERS_DISQUE: Record<string, string> = {
  title: 'titre',
  created: 'cree',
  modified: 'modifie',
  // Le domaine de travail, distinct du `contexte` d'une décision.
  area: 'domaine',
  status: 'statut',
  start: 'debut',
  due: 'echeance',
  milestones: 'jalons',
  repo: 'depot',
  project: 'projet',
  projects: 'projets',
  origin: 'origine',
  meeting: 'reunion',
  transcribedAt: 'transcrit',
  summary: 'compteRendu',
  context: 'contexte',
  choice: 'choix',
}

const VERS_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(VERS_DISQUE).map(([code, disque]) => [disque, code]),
)

/** Clés d'un jalon, qui a son propre vocabulaire imbriqué. */
const JALON_VERS_DISQUE: Record<string, string> = {
  title: 'titre',
  due: 'echeance',
  reached: 'atteint',
}
const JALON_VERS_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(JALON_VERS_DISQUE).map(([code, disque]) => [disque, code]),
)

const traduire = (o: unknown, table: Record<string, string>): Record<string, unknown> => {
  if (typeof o !== 'object' || o === null) return {}
  return Object.fromEntries(
    Object.entries(o as Record<string, unknown>).map(([cle, v]) => [table[cle] ?? cle, v]),
  )
}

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
export function recomposer(donnees: Record<string, unknown>, content: string): string {
  const propres = Object.fromEntries(
    Object.entries(donnees).filter(([, v]) => v !== undefined && v !== null),
  )
  if (Object.keys(propres).length === 0) return content
  return `---\n${stringifyYaml(propres).trimEnd()}\n---\n${content}`
}

const tableau = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []

const texte = (v: unknown): string | undefined =>
  v === undefined || v === null ? undefined : String(v)

/**
 * Construit une entité typée depuis un fichier du coffre.
 *
 * Un fichier sans champ `type` devient une note libre : c'est ce qui permet
 * d'ouvrir un coffre Obsidian existant sans rien y modifier.
 */
export function versEntite(id: string, brut: string, horodatage: string): Entity {
  const { donnees: disque, content } = decouper(brut)
  const d = traduire(disque, VERS_CODE)

  const brutType = String(d.type ?? 'note')
  const type: EntityType = (TYPES as readonly string[]).includes(brutType)
    ? (brutType as EntityType)
    : 'note'

  const base = {
    id,
    title: String(d.title ?? nomDeFichier(id)),
    created: String(d.created ?? horodatage),
    modified: String(d.modified ?? horodatage),
    content,
    links: extraireLiens(content),
    tags: tableau(d.tags),
    area: texte(d.area)?.trim() || undefined,
  }

  switch (type) {
    case 'projet':
      return {
        ...base,
        type,
        status: (d.status as never) ?? 'actif',
        start: texte(d.start),
        due: texte(d.due),
        milestones: Array.isArray(d.milestones)
          ? (d.milestones.map((j) => traduire(j, JALON_VERS_CODE)) as never)
          : [],
        repo: texte(d.repo),
      }
    case 'action':
      return {
        ...base,
        type,
        status: (d.status as never) ?? 'a-faire',
        project: texte(d.project),
        start: texte(d.start),
        due: texte(d.due),
        origin: (d.origin as never) ?? 'manuel',
        meeting: texte(d.meeting),
      }
    case 'reunion':
      return {
        ...base,
        type,
        date: String(d.date ?? base.created),
        participants: tableau(d.participants),
        projects: tableau(d.projects),
        audio: texte(d.audio),
        transcribedAt: texte(d.transcribedAt),
        summary: texte(d.summary),
      }
    case 'decision':
      return {
        ...base,
        type,
        date: String(d.date ?? base.created),
        project: texte(d.project),
        meeting: texte(d.meeting),
        context: String(d.context ?? ''),
        choice: String(d.choice ?? ''),
        consequences: String(d.consequences ?? ''),
      }
    case 'personne':
      return { ...base, type, email: texte(d.email) }
    default:
      return { ...base, type: 'note', project: texte(d.project) }
  }
}

/** Sérialise une entité vers le format fichier. `content` et champs dérivés exclus. */
export function versFichier(e: Entity): string {
  const { id: _id, content, links: _links, ...reste } = e
  const disque = traduire(reste, VERS_DISQUE)
  if (Array.isArray(disque.jalons)) {
    disque.jalons = disque.jalons.map((j) => traduire(j, JALON_VERS_DISQUE))
  }
  return recomposer(disque, content)
}

const nomDeFichier = (chemin: string): string =>
  chemin.split('/').pop()?.replace(/\.md$/i, '') ?? chemin
