/**
 * Splits a note into rendered segments: Markdown, ` ```hub ` blocks (ADR-0006)
 * and runnable code cells (ADR-0003).
 *
 * Markdown is rendered with raw HTML off (`html: false`): the content is local
 * and it is the user's own, but disabling HTML removes any need to sanitise.
 */
import MarkdownIt from 'markdown-it'
import { parse as parseYaml } from 'yaml'
import type { Critere, CritereAgrege } from '../ports'
import { analyserBloc, construireCritere, ErreurBloc, type BlocHub } from './hub'

export type Langage = 'typescript' | 'javascript'

export interface Cellule {
  code: string
  langage: Langage
  /** Queries declared at the head of the cell, injected before it runs. */
  requetes: Record<string, Critere | CritereAgrege>
  /** Offset just past the fence, used to write the output back into the note. */
  fin: number
}

export type Segment =
  | { genre: 'markdown'; html: string }
  | { genre: 'hub'; bloc: BlocHub }
  | { genre: 'cellule'; cellule: Cellule }
  | { genre: 'mermaid'; source: string }
  | { genre: 'erreur'; message: string; source: string }

const FENCE = /^[ \t]*```([^\n`]*)\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/gm
const INFO_CODE = /^(ts|typescript|js|javascript)\s+run$/i
/** Déclaration de requêtes en tête de cellule : `/* hub … *\/`. */
const ENTETE_HUB = /^\s*\/\*\s*hub\s*\r?\n([\s\S]*?)\*\//

const md = new MarkdownIt({ html: false, linkify: true, typographer: false })

/**
 * Prefixes relative image paths with the vault's base URL.
 *
 * An `<img src="images/a.png">` loads nothing inside a webview: it has to go
 * through the `asset:` protocol. Absolute URLs and `data:` URIs are left be.
 */
md.renderer.rules.image = (jetons, i, options, env, self) => {
  const jeton = jetons[i]
  const src = String(jeton.attrGet('src') ?? '')
  const base = (env as { base?: string })?.base
  if (base && !/^[a-z][a-z0-9+.-]*:|^\/\//i.test(src)) {
    jeton.attrSet('src', `${base.replace(/\/$/, '')}/${src.replace(/^\.?\//, '')}`)
  }
  return self.renderToken(jetons, i, options)
}

// Inline rule for wikilinks: emits a link carrying `data-lien`, which the
// view intercepts through click delegation.
md.inline.ruler.before('link', 'wikilink', (state, silent) => {
  const src = state.src
  if (src.charCodeAt(state.pos) !== 0x5b || src.charCodeAt(state.pos + 1) !== 0x5b) return false
  const fin = src.indexOf(']]', state.pos + 2)
  if (fin < 0) return false

  const brut = src.slice(state.pos + 2, fin)
  const [cible, alias] = brut.split('|')
  const propre = cible.split('#')[0].trim()
  if (!propre) return false

  if (!silent) {
    const ouvrir = state.push('link_open', 'a', 1)
    ouvrir.attrs = [
      ['href', '#'],
      ['data-lien', propre],
      ['class', 'wikilink'],
    ]
    const texte = state.push('text', '', 0)
    texte.content = (alias ?? propre).trim()
    state.push('link_close', 'a', -1)
  }
  state.pos = fin + 2
  return true
})

function analyserCellule(info: string, corps: string, fin: number): Cellule {
  const mot = info.trim().split(/\s+/)[0].toLowerCase()
  const langage: Langage = mot === 'js' || mot === 'javascript' ? 'javascript' : 'typescript'

  const entete = corps.match(ENTETE_HUB)
  if (!entete) return { code: corps, langage, requetes: {}, fin }

  let brut: unknown
  try {
    brut = parseYaml(entete[1]) ?? {}
  } catch (e) {
    throw new ErreurBloc(`En-tête hub invalide : ${e instanceof Error ? e.message : String(e)}`)
  }
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) {
    throw new ErreurBloc("L'en-tête hub attend un objet « nom: critère ».")
  }

  const requetes: Record<string, Critere | CritereAgrege> = {}
  for (const [nom, critere] of Object.entries(brut as Record<string, unknown>)) {
    if (typeof critere !== 'object' || critere === null || Array.isArray(critere)) {
      throw new ErreurBloc(`La requête « ${nom} » attend un objet.`)
    }
    requetes[nom] = construireCritere(critere as Record<string, unknown>)
  }
  return { code: corps, langage, requetes, fin }
}

/**
 * Splits a note's body into segments, in order.
 *
 * `base` is the URL under which the webview can read the vault; it resolves
 * images referenced by a relative path.
 */
export function decouperRendu(content: string, base?: string): Segment[] {
  const segments: Segment[] = []
  let dernier = 0

  const pousserMarkdown = (jusqua: number) => {
    const avant = content.slice(dernier, jusqua)
    if (avant.trim()) segments.push({ genre: 'markdown', html: md.render(avant, { base }) })
  }

  FENCE.lastIndex = 0
  for (const m of content.matchAll(FENCE)) {
    const info = m[1].trim()
    const estHub = info === 'hub'
    const estCode = INFO_CODE.test(info)
    const estMermaid = info.toLowerCase() === 'mermaid'
    // Other fences stay Markdown: markdown-it renders them itself.
    if (!estHub && !estCode && !estMermaid) continue

    const i = m.index!
    const fin = i + m[0].length
    pousserMarkdown(i)
    try {
      if (estMermaid) segments.push({ genre: 'mermaid', source: m[2] })
      else {
        segments.push(
          estHub
            ? { genre: 'hub', bloc: analyserBloc(m[2]) }
            : { genre: 'cellule', cellule: analyserCellule(info, m[2], fin) },
        )
      }
    } catch (e) {
      segments.push({
        genre: 'erreur',
        message: e instanceof ErreurBloc ? e.message : String(e),
        source: m[2].trim(),
      })
    }
    dernier = fin
  }

  pousserMarkdown(content.length)
  return segments
}

const FENCE_SORTIE = /^[ \t]*```sortie[ \t]*\r?\n[\s\S]*?^[ \t]*```[ \t]*$\r?\n?/m

/**
 * Inserts a cell's output just below it, as a ` ```sortie ` fence (ADR-0003) —
 * so it is visible in Obsidian too. A previous output in the same place is
 * replaced, never stacked.
 */
export function insererSortie(content: string, fin: number, sortie: string): string {
  const avant = content.slice(0, fin)
  let apres = content.slice(fin)

  const separateur = apres.match(/^\r?\n\s*/)?.[0] ?? '\n'
  const reste = apres.slice(separateur.length)
  apres = FENCE_SORTIE.test(reste) ? reste.replace(FENCE_SORTIE, '') : reste

  const bloc = `\`\`\`sortie\n${sortie.replace(/\s+$/, '')}\n\`\`\`\n`
  return `${avant}\n\n${bloc}${apres.startsWith('\n') ? apres : `\n${apres}`}`
}
