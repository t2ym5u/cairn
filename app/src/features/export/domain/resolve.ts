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
import { parseBlock, isAggregate, type HubBlock } from '../../hub/domain/hub'

const HUB_FENCE = /^[ \t]*```hub[ \t]*\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/gm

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

/** An agregat: one line per group, which reads better than a table of two. */
export function toList(bloc: HubBlock, groupes: Group[]): string {
  const titre = bloc.title ? `**${bloc.title}**\n\n` : ''
  if (!groupes.length) return `${titre}_—_\n`
  const lignes = groupes.map((g) => `- ${g.key ?? '—'} : ${g.value}`).join('\n')
  return `${titre}${lignes}\n`
}

export interface Resolver {
  chercher(criterion: HubBlock['criterion']): Promise<{ entity: Entity }[]>
  agreger(criterion: HubBlock['criterion']): Promise<Group[]>
}

/**
 * Replaces every `hub` fence by its result.
 *
 * A fence that fails to parse is **left as it is** rather than dropped: the
 * reader then sees something is wrong, which beats a document silently
 * missing a table its author expected.
 */
export async function resolveBlocks(
  markdown: string,
  resolver: Resolver,
): Promise<string> {
  const fences = [...markdown.matchAll(HUB_FENCE)]
  if (!fences.length) return markdown

  let out = ''
  let caret = 0
  for (const m of fences) {
    out += markdown.slice(caret, m.index!)
    caret = m.index! + m[0].length
    try {
      const bloc = parseBlock(m[1])
      out += isAggregate(bloc.criterion)
        ? toList(bloc, await resolver.agreger(bloc.criterion))
        : toTable(
            bloc,
            (await resolver.chercher(bloc.criterion)).map((r) => r.entity),
          )
    } catch {
      out += m[0]
    }
  }
  return out + markdown.slice(caret)
}
