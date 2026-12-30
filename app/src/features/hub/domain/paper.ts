/**
 * A ` ```hub ` block on paper.
 *
 * A block exported as its **query** is useless: nobody hands someone a
 * document saying `types: [action]`. So the query is run and its result
 * written as Markdown — a table, or a list for an aggregate — which then
 * renders itself in both the PDF and the DOCX, for free.
 *
 * The export calls this through the fence contribution and knows nothing of
 * `hub` (ADR-0017).
 */
import {
  type Entity,
  type Group,
  type IndexPort,
  isAggregate,
  type QueryField,
  readField,
} from '../../api'
import { type HubBlock, parseBlock } from './hub'

const cell = (v: unknown): string =>
  v === undefined || v === null || v === '' ? '—' : String(v).replace(/\|/g, '\\|')

/** A Markdown table: the one shape every exporter already knows how to draw. */
export function toTable(bloc: HubBlock, entities: Entity[]): string {
  const rows = entities.map((e) =>
    bloc.columns.map((c) => cell(readField(e, c as QueryField))).join(' | '),
  )
  const header = bloc.columns.join(' | ')
  const separator = bloc.columns.map(() => '---').join(' | ')
  const titre = bloc.title ? `**${bloc.title}**\n\n` : ''
  if (!rows.length) return `${titre}_—_\n`
  return `${titre}| ${header} |\n| ${separator} |\n${rows.map((r) => `| ${r} |`).join('\n')}\n`
}

/** An aggregate: one line per group, which reads better than a table of two. */
export function toList(bloc: HubBlock, groupes: Group[]): string {
  const titre = bloc.title ? `**${bloc.title}**\n\n` : ''
  if (!groupes.length) return `${titre}_—_\n`
  const lignes = groupes.map((g) => `- ${g.key ?? '—'} : ${g.value}`).join('\n')
  return `${titre}${lignes}\n`
}

/** The block's result. Throws on a block that does not parse. */
export async function toPaper(
  source: string,
  index: Pick<IndexPort, 'chercher' | 'agreger'>,
): Promise<string> {
  const bloc = parseBlock(source)
  return isAggregate(bloc.criterion)
    ? toList(bloc, await index.agreger(bloc.criterion))
    : toTable(
        bloc,
        (await index.chercher(bloc.criterion)).map((r) => r.entity),
      )
}
