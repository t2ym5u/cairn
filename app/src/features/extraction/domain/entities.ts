/**
 * Turns an extraction into **real entities** of the vault.
 *
 * Without this step a meeting's actions stay Markdown: they enter no indicator,
 * neither « open actions » nor « without a due date ». The path from « I
 * recorded a meeting » to « my dashboard knows » stopped there.
 *
 * Nothing is created automatically: we **propose**, the user reviews. A model
 * must not populate a vault without being read first.
 */
import type { Extraction } from '../../../ports'
import { isAction, isDecision, type Entity, type Meeting } from '../../../domain/types'

/** Forgiving comparison: case, accents and spaces do not tell two titles apart. */
export const normaliseTitle = (raw: string): string =>
  raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export interface ActionDraft {
  genre: 'action'
  title: string
  due?: string
  assigneA?: string
  /** True when an equivalent entity is already attached to this meeting. */
  already: boolean
}

export interface DecisionDraft {
  genre: 'decision'
  title: string
  context: string
  choice: string
  consequences: string
  already: boolean
}

export type Draft = ActionDraft | DecisionDraft

/**
 * Proposes the entities to create from an extraction.
 *
 * Duplicates are not dropped but **marked**: replaying an extraction must
 * neither duplicate silently nor hide what the model found.
 */
export function propose(
  extraction: Extraction,
  meeting: Meeting,
  entities: Entity[],
): Draft[] {
  const knownActions = new Set(
    entities
      .filter(isAction)
      .filter((a) => a.meeting === meeting.id)
      .map((a) => normaliseTitle(a.title)),
  )
  const knownDecisions = new Set(
    entities
      .filter(isDecision)
      .filter((d) => d.meeting === meeting.id)
      .map((d) => normaliseTitle(d.title)),
  )

  const actions: Draft[] = extraction.actions
    .filter((a) => a.title.trim())
    .map((a) => ({
      genre: 'action',
      title: a.title.trim(),
      due: a.due,
      assigneA: a.assigneA,
      already: knownActions.has(normaliseTitle(a.title)),
    }))

  const decisions: Draft[] = extraction.decisions
    .filter((d) => d.title.trim())
    .map((d) => ({
      genre: 'decision',
      title: d.title.trim(),
      context: d.context,
      choice: d.choice,
      consequences: d.consequences,
      already: knownDecisions.has(normaliseTitle(d.title)),
    }))

  return [...actions, ...decisions]
}

/**
 * Body of an action that came out of a meeting.
 *
 * `assignedTo` appears there as text rather than a field: the data model stays
 * single-user, and a name pulled from a transcript is far too uncertain to
 * become a reference to a `personne` entity.
 */
export function actionBody(draft: ActionDraft, meeting: Meeting): string {
  const rows: string[] = []
  if (draft.assigneA) rows.push(`Assigné à : ${draft.assigneA}`, '')
  rows.push(`Issu de [[${meeting.id.replace(/\.md$/i, '')}]].`)
  return `${rows.join('\n')}\n`
}
