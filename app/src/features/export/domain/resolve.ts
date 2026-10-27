/**
 * Turning a note's live blocks into something paper can carry.
 *
 * A `hub` fence exported as its **query** is useless: nobody hands someone a
 * document saying `types: [action]`. So the query is run and its result
 * written back as a Markdown table — which then renders itself in both the
 * PDF and the DOCX, for free.
 *
 * The substitution happens on the Markdown, before anything is rendered,
 * precisely so that both formats benefit without either knowing about `hub`.
 */
import { readField } from '../../../domain/fields'
import type { QueryField, Group } from '../../../ports'
import type { Entity } from '../../../domain/types'
import { analyserBloc, estAgrege, type BlocHub } from '../../hub/domain/hub'

const CLOTURE_HUB = /^[ \t]*```hub[ \t]*\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/gm

const cellule = (v: unknown): string =>
  v === undefined || v === null || v === '' ? '—' : String(v).replace(/\|/g, '\\|')

/** A Markdown table: the one shape every exporter already knows how to draw. */
export function versTableau(bloc: BlocHub, entities: Entity[]): string {
  const rows = entities.map((e) =>
    bloc.columns.map((c) => cellule(readField(e, c as QueryField))).join(' | '),
  )
  const header = bloc.columns.join(' | ')
  const separator = bloc.columns.map(() => '---').join(' | ')
  const titre = bloc.title ? `**${bloc.title}**\n\n` : ''
  if (!rows.length) return `${titre}_—_\n`
  return `${titre}| ${header} |\n| ${separator} |\n${rows.map((r) => `| ${r} |`).join('\n')}\n`
}

/** An aggregate: one line per group, which reads better than a table of two. */
export function versListe(bloc: BlocHub, groupes: Group[]): string {
  const titre = bloc.title ? `**${bloc.title}**\n\n` : ''
  if (!groupes.length) return `${titre}_—_\n`
  return titre + groupes.map((g) => `- ${g.key ?? '—'} : ${g.value}`).join('\n') + '\n'
}

export interface Resolveur {
  chercher(critere: BlocHub['critere']): Promise<{ entity: Entity }[]>
  agreger(critere: BlocHub['critere']): Promise<Group[]>
}

/**
 * Replaces every `hub` fence by its result.
 *
 * A fence that fails to parse is **left as it is** rather than dropped: the
 * reader then sees something is wrong, which beats a document silently
 * missing a table its author expected.
 */
export async function resoudreBlocs(
  markdown: string,
  resolveur: Resolveur,
): Promise<string> {
  const clotures = [...markdown.matchAll(CLOTURE_HUB)]
  if (!clotures.length) return markdown

  let out = ''
  let curseur = 0
  for (const m of clotures) {
    out += markdown.slice(curseur, m.index!)
    curseur = m.index! + m[0].length
    try {
      const bloc = analyserBloc(m[1])
      out += estAgrege(bloc.critere)
        ? versListe(bloc, await resolveur.agreger(bloc.critere))
        : versTableau(
            bloc,
            (await resolveur.chercher(bloc.critere)).map((r) => r.entity),
          )
    } catch {
      out += m[0]
    }
  }
  return out + markdown.slice(curseur)
}
