/**
 * Splits a note into rendered segments: Markdown, ` ```hub ` blocks (ADR-0006)
 * and runnable code cells (ADR-0003).
 *
 * Markdown is rendered with raw HTML off (`html: false`): the content is local
 * and it is the user's own, but disabling HTML removes any need to sanitise.
 */
import MarkdownIt from 'markdown-it'
import { parse as parseYaml } from 'yaml'
import type { Criterion, AggregateCriterion } from '../ports'
import {
  parseBlock,
  parseCriterion,
  BlockError,
  type BlocHub,
} from '../features/hub/domain/hub'

export type Language = 'typescript' | 'javascript'

export interface Cell {
  code: string
  langage: Language
  /** Queries declared at the head of the cell, injected before it runs. */
  queries: Record<string, Criterion | AggregateCriterion>
  /** Offset just past the fence, used to write the output back into the note. */
  end: number
}

export type Segment =
  | { genre: 'markdown'; html: string }
  | { genre: 'hub'; block: BlocHub }
  | { genre: 'cellule'; cell: Cell }
  | { genre: 'mermaid'; source: string }
  | { genre: 'erreur'; message: string; source: string }

const FENCE = /^[ \t]*```([^\n`]*)\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/gm
const CODE_INFO = /^(ts|typescript|js|javascript)\s+run$/i
/** Query declaration at the head of a cell: `/* hub … *\/`. */
const HUB_HEADER = /^\s*\/\*\s*hub\s*\r?\n([\s\S]*?)\*\//

const md = new MarkdownIt({ html: false, linkify: true, typographer: false })

/**
 * `<br>` is the one HTML tag the preview honours.
 *
 * `html: false` is deliberate — a note must not be able to inject markup — but
 * Milkdown serialises an empty paragraph as `<br />`, so a note round-tripped
 * through the block editor showed « <br /> » in plain text. Allowing exactly
 * this one void tag fixes that without opening the door: everything else is
 * still escaped.
 */
const BR = /^<br\s*\/?>/i

md.inline.ruler.before('text', 'br-html', (state, silent) => {
  const m = state.src.slice(state.pos).match(BR)
  if (!m) return false
  if (!silent) state.push('hardbreak', 'br', 0)
  state.pos += m[0].length
  return true
})

/**
 * Prefixes relative image paths with the vault's base URL.
 *
 * An `<img src="images/a.png">` loads nothing inside a webview: it has to go
 * through the `asset:` protocol. Absolute URLs and `data:` URIs are left be.
 */
/**
 * Resolves an image path against the vault's base URL.
 *
 * Shared by the preview and the block editor: an image has to display the same
 * way in both, and the rule — leave absolute URLs and `data:` URIs alone — is
 * the kind that drifts if it is written twice.
 */
export function resolveAsset(src: string, base?: string): string {
  if (!base || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(src)) return src
  return `${base.replace(/\/$/, '')}/${src.replace(/^\.?\//, '')}`
}

/**
 * Turns `- [ ] …` into a real, clickable checkbox.
 *
 * markdown-it leaves the brackets as text. We replace them by an `<input>`
 * carrying **the source line** of its list item: that is what lets a click be
 * applied back to the Markdown without matching text, which breaks as soon as
 * two tasks say the same thing — the normal case in a checklist.
 *
 * `data-ligne` is relative to the string being rendered. The preview renders
 * section by section, so it adds the section's own line offset back.
 */
const INLINE_TASK = /^\[( |x|X)\]\s/

md.core.ruler.push('taches', (state) => {
  const tokens = state.tokens
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== 'list_item_open') continue
    const ligne = tokens[i].map?.[0]
    if (ligne === undefined) continue

    // Le contenu du premier paragraphe de l'élément.
    const inline = tokens.slice(i + 1, i + 4).find((j) => j.type === 'inline')
    if (!inline) continue
    const m = inline.content.match(INLINE_TASK)
    if (!m) continue

    const fait = m[1].toLowerCase() === 'x'
    inline.content = inline.content.slice(m[0].length)
    const premier = inline.children?.[0]
    if (premier && premier.type === 'text') {
      premier.content = premier.content.replace(INLINE_TASK, '')
    }

    const checkbox = new state.Token('html_inline', '', 0)
    checkbox.content =
      `<input type="checkbox" class="tache" data-ligne="${ligne}"` +
      `${fait ? ' checked' : ''}> `
    inline.children = [checkbox, ...(inline.children ?? [])]
    tokens[i].attrJoin('class', 'tache-item')
  }
  return true
})

/**
 * Obsidian-style callouts: `> [!note]` and friends.
 *
 * A callout **is** a blockquote — that is the whole point. The marker is a
 * convention Obsidian understands, so a note stays readable there, and a vault
 * opened anywhere else degrades to an ordinary quote rather than to a broken
 * block (ADR-0001). We only strip the marker and tag the quote so the stylesheet
 * can colour it.
 *
 * An unknown type keeps the generic style rather than being dropped: the note
 * is the user's, and inventing a rule about which words are allowed would only
 * produce surprises.
 */
const MARKER = /^\[!(\w+)\]\s*/

md.core.ruler.push('callouts', (state) => {
  const tokens = state.tokens
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== 'blockquote_open') continue
    const inline = tokens.slice(i + 1, i + 4).find((j) => j.type === 'inline')
    if (!inline) continue

    const m = inline.content.match(MARKER)
    if (!m) continue

    inline.content = inline.content.slice(m[0].length)
    const premier = inline.children?.[0]
    if (premier && premier.type === 'text') {
      premier.content = premier.content.replace(MARKER, '')
    }
    tokens[i].attrJoin('class', `encadre encadre-${m[1].toLowerCase()}`)
  }
  return true
})

md.renderer.rules.image = (tokens, i, options, env, self) => {
  const token = tokens[i]
  const src = String(token.attrGet('src') ?? '')
  token.attrSet('src', resolveAsset(src, (env as { base?: string })?.base))
  return self.renderToken(tokens, i, options)
}

// Inline rule for wikilinks: emits a link carrying `data-lien`, which the
// view intercepts through click delegation.
md.inline.ruler.before('link', 'wikilink', (state, silent) => {
  const src = state.src
  if (src.charCodeAt(state.pos) !== 0x5b || src.charCodeAt(state.pos + 1) !== 0x5b)
    return false
  const end = src.indexOf(']]', state.pos + 2)
  if (end < 0) return false

  const raw = src.slice(state.pos + 2, end)
  const [cible, alias] = raw.split('|')
  const clean = cible.split('#')[0].trim()
  if (!clean) return false

  if (!silent) {
    const open = state.push('link_open', 'a', 1)
    open.attrs = [
      ['href', '#'],
      ['data-lien', clean],
      ['class', 'wikilink'],
    ]
    const text = state.push('text', '', 0)
    text.content = (alias ?? clean).trim()
    state.push('link_close', 'a', -1)
  }
  state.pos = end + 2
  return true
})

function parseCell(info: string, corps: string, end: number): Cell {
  const mot = info.trim().split(/\s+/)[0].toLowerCase()
  const langage: Language =
    mot === 'js' || mot === 'javascript' ? 'javascript' : 'typescript'

  const header = corps.match(HUB_HEADER)
  if (!header) return { code: corps, langage, queries: {}, end }

  let raw: unknown
  try {
    raw = parseYaml(header[1]) ?? {}
  } catch (e) {
    throw new BlockError(
      `En-tête hub invalide : ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new BlockError("L'en-tête hub attend un objet « nom: critère ».")
  }

  const queries: Record<string, Criterion | AggregateCriterion> = {}
  for (const [name, criterion] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof criterion !== 'object' || criterion === null || Array.isArray(criterion)) {
      throw new BlockError(`La requête « ${name} » attend un objet.`)
    }
    queries[name] = parseCriterion(criterion as Record<string, unknown>)
  }
  return { code: corps, langage, queries, end }
}

/**
 * Splits a note's body into segments, in order.
 *
 * `base` is the URL under which the webview can read the vault; it resolves
 * images referenced by a relative path.
 */
export function splitRender(content: string, base?: string): Segment[] {
  const segments: Segment[] = []
  let dernier = 0

  const pushMarkdown = (jusqua: number) => {
    const before = content.slice(dernier, jusqua)
    if (before.trim())
      segments.push({ genre: 'markdown', html: md.render(before, { base }) })
  }

  FENCE.lastIndex = 0
  for (const m of content.matchAll(FENCE)) {
    const info = m[1].trim()
    const isHub = info === 'hub'
    const isCode = CODE_INFO.test(info)
    const isMermaid = info.toLowerCase() === 'mermaid'
    // Other fences stay Markdown: markdown-it renders them itself.
    if (!isHub && !isCode && !isMermaid) continue

    const i = m.index!
    const end = i + m[0].length
    pushMarkdown(i)
    try {
      if (isMermaid) segments.push({ genre: 'mermaid', source: m[2] })
      else {
        segments.push(
          isHub
            ? { genre: 'hub', block: parseBlock(m[2]) }
            : { genre: 'cellule', cell: parseCell(info, m[2], end) },
        )
      }
    } catch (e) {
      segments.push({
        genre: 'erreur',
        message: e instanceof BlockError ? e.message : String(e),
        source: m[2].trim(),
      })
    }
    dernier = end
  }

  pushMarkdown(content.length)
  return segments
}

const OUTPUT_FENCE = /^[ \t]*```sortie[ \t]*\r?\n[\s\S]*?^[ \t]*```[ \t]*$\r?\n?/m

/**
 * Inserts a cell's output just below it, as a ` ```sortie ` fence (ADR-0003) —
 * so it is visible in Obsidian too. A previous output in the same place is
 * replaced, never stacked.
 */
/**
 * The whole document as static HTML — for print and for export.
 *
 * Fences that would run on screen (`hub`, `ts run`, `mermaid`) are drawn as
 * code here: paper executes nothing. A caller that wants a query's *result*
 * on paper resolves it before calling, which `features/export` does.
 */
export function render(content: string, base?: string): string {
  return splitRender(content, base)
    .map((s) => {
      if (s.genre === 'markdown') return s.html
      if (s.genre === 'cellule')
        return `<pre><code>${escapeHtml(s.cell.code)}</code></pre>`
      if (s.genre === 'mermaid')
        return `<pre><code>${escapeHtml(s.source)}</code></pre>`
      if (s.genre === 'hub') {
        return `<pre><code>${escapeHtml(JSON.stringify(s.block.criterion, null, 2))}</code></pre>`
      }
      return `<pre><code>${escapeHtml(s.source)}</code></pre>`
    })
    .join('\n')
}

const escapeHtml = (s: string): string =>
  s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c)

export function insertOutput(content: string, end: number, output: string): string {
  const before = content.slice(0, end)
  let after = content.slice(end)

  const separator = after.match(/^\r?\n\s*/)?.[0] ?? '\n'
  const reste = after.slice(separator.length)
  after = OUTPUT_FENCE.test(reste) ? reste.replace(OUTPUT_FENCE, '') : reste

  const block = `\`\`\`sortie\n${output.replace(/\s+$/, '')}\n\`\`\`\n`
  return `${before}\n\n${block}${after.startsWith('\n') ? after : `\n${after}`}`
}
