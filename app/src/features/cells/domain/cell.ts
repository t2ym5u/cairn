/**
 * A runnable cell: ` ```ts run ` or ` ```js run ` (ADR-0003).
 *
 * The fence is claimed here rather than in the core's renderer: with the
 * feature switched off, nothing claims it and the note shows plain code.
 */
import { parse as parseYaml } from 'yaml'
import {
  type AggregateCriterion,
  BlockError,
  type Criterion,
  parseCriterion,
} from '../../api'

export type Language = 'typescript' | 'javascript'

export interface Cell {
  code: string
  lang: Language
  /** Queries declared at the head of the cell, injected before it runs. */
  queries: Record<string, Criterion | AggregateCriterion>
  /** Offset just past the fence, used to write the output back into the note. */
  end: number
}

const CODE_INFO = /^(ts|typescript|js|javascript)\s+run$/i
/** Query declaration at the head of a cell: `/* hub … *\/`. */
const HUB_HEADER = /^\s*\/\*\s*hub\s*\r?\n([\s\S]*?)\*\//

export const claimsCell = (info: string): boolean => CODE_INFO.test(info)

export function parseCell(info: string, corps: string, end: number): Cell {
  const word = info.trim().split(/\s+/)[0].toLowerCase()
  const lang: Language =
    word === 'js' || word === 'javascript' ? 'javascript' : 'typescript'

  const header = corps.match(HUB_HEADER)
  if (!header) return { code: corps, lang, queries: {}, end }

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
  return { code: corps, lang, queries, end }
}
