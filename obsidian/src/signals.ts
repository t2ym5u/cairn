/**
 * Where a refusal turned signal shows up (ADR-0018).
 *
 * The daily summary of the application (`resume`), plus the one signal it did
 * not need while it could refuse: more active subjects than the limit. A
 * status-bar item counts the alerts; a click opens the whole summary.
 */
import { type App, Modal } from 'obsidian'
import {
  canOpenProject,
  daysSince,
  type Entity,
  resume,
  reviewDue,
  type Translator,
} from './core'

export interface Line {
  text: string
  alert: boolean
}

/** The summary as lines, alerts first. Empty when there is nothing to say. */
export interface ReviewState {
  last: string
  cadence: number
}

export function summaryLines(
  entities: Entity[],
  limit: number,
  t: Translator,
  reviewState?: ReviewState,
  now = Date.now(),
): Line[] {
  const lines: Line[] = []
  // A ritual nothing reminds you of is a ritual you stop doing.
  if (reviewState && reviewDue(reviewState.last, reviewState.cadence, now)) {
    const days = reviewState.last ? daysSince(reviewState.last, now) : null
    lines.push({
      text: days === null ? t('review.never') : t('review.dueSince', { n: days }),
      alert: true,
    })
  }
  // `canOpenProject` refuses at the limit; a signal is due only *past* it.
  const refusal = canOpenProject(entities, limit)
  if (refusal && refusal.actifs > limit) {
    lines.push({
      text: t('cairn.signal.tooManyProjects', { n: refusal.actifs, limite: limit }),
      alert: true,
    })
  }
  for (const s of resume(entities, now)) {
    if (s.nombre > 0)
      lines.push({ text: t(`signal.${s.key}`, s.params), alert: s.gravite === 'alerte' })
  }
  return lines.sort((a, b) => Number(b.alert) - Number(a.alert))
}

export class SummaryModal extends Modal {
  constructor(app: App, t: Translator, lines: Line[]) {
    super(app)
    this.setTitle(t('cairn.summary'))
    if (!lines.length) {
      this.contentEl.createEl('p', { text: t('cairn.summary.empty') })
      return
    }
    const list = this.contentEl.createEl('ul')
    for (const l of lines) {
      list.createEl('li', { text: l.text, cls: l.alert ? 'cairn-alert' : undefined })
    }
  }
}
