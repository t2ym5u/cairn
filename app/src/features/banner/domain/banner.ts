/**
 * The one line a note says about itself.
 *
 * **The rule that decides whether this works: it is silent when there is
 * nothing to say.** A banner that always shows something becomes wallpaper
 * within a week, and wallpaper is what every figure on the dashboard had
 * already become (ADR-0014). So nothing here reports a word count, a reading
 * time or a creation date: those answer no question anyone has in front of a
 * note.
 *
 * What it does report is **consequence** — what this note is waiting on, what
 * it is blocking, what it is missing, and what came out of it.
 */
import {
  isAction,
  isDecision,
  isMeeting,
  isProject,
  type Entity,
} from '../../../domain/types'

const JOUR = 86_400_000

export type Ton = 'alerte' | 'information' | 'calme'

export interface Mention {
  /** `banner.<name>`, resolved by the interface. */
  cle: string
  params: Record<string, string | number>
  ton: Ton
}

/**
 * Whole days between a vault date and now.
 *
 * Both ends are read **at midday**, like everywhere else in this codebase: a
 * field may hold a bare day (`2026-10-15`) or a full timestamp, and comparing
 * one against the other lands a day off — which on a banner reads as a lie.
 */
function jours(depuis: string, maintenant: number): number {
  const d = Date.parse(`${depuis.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(d)) return 0
  const midi = new Date(maintenant)
  midi.setHours(12, 0, 0, 0)
  return Math.max(0, Math.round((midi.getTime() - d) / JOUR))
}

export interface ContexteBandeau {
  entities: Entity[]
  maintenant?: number
  /** Days after which an open action is probably not an action any more. */
  seuilEnsablement?: number
}

/**
 * What a note has to say, most pressing first.
 *
 * Returns an empty list for a healthy note — and that silence is the signal
 * that the note needs nothing.
 */
export function bandeau(e: Entity, ctx: ContexteBandeau): Mention[] {
  const maintenant = ctx.maintenant ?? Date.now()
  const ensable = ctx.seuilEnsablement ?? 90
  const out: Mention[] = []

  if (isAction(e)) {
    const ouverte = e.status === 'a-faire' || e.status === 'en-cours'

    if (e.status === 'en-attente') {
      out.push({
        cle: e.attendDe ? 'banner.attendDepuis' : 'banner.attendSansQui',
        params: { qui: e.attendDe ?? '', n: jours(e.modified, maintenant) },
        ton: 'information',
      })
    }
    if (ouverte && e.due && jours(e.due, maintenant) > 0) {
      out.push({
        cle: 'banner.enRetard',
        params: { n: jours(e.due, maintenant) },
        ton: 'alerte',
      })
    }
    if (ouverte && !e.due) {
      out.push({ cle: 'banner.sansEcheance', params: {}, ton: 'alerte' })
    }
    if (ouverte && jours(e.created, maintenant) >= ensable) {
      out.push({
        cle: 'banner.ensablee',
        params: { n: jours(e.created, maintenant) },
        ton: 'information',
      })
    }
    if (!e.project) {
      out.push({ cle: 'banner.sansProjet', params: {}, ton: 'information' })
    }
  }

  if (isProject(e)) {
    const actions = ctx.entities.filter(isAction).filter((a) => a.project === e.id)
    const faites = actions.filter((a) => a.status === 'fait').length
    const attente = actions.filter((a) => a.status === 'en-attente').length

    if (!actions.length) {
      out.push({ cle: 'banner.aucuneAction', params: {}, ton: 'alerte' })
    } else {
      out.push({
        cle: 'banner.avancement',
        params: { faites, total: actions.length },
        ton: 'calme',
      })
    }
    if (attente) {
      out.push({
        cle: 'banner.projetEnAttente',
        params: { n: attente },
        ton: 'information',
      })
    }
    if (e.status === 'actif') {
      const dort = jours(e.modified, maintenant)
      if (dort >= 30) {
        out.push({ cle: 'banner.dort', params: { n: dort }, ton: 'alerte' })
      }
    }
  }

  if (isMeeting(e)) {
    const nees = ctx.entities
      .filter(isAction)
      .filter((a) => (a as { meeting?: string }).meeting === e.id).length
    if (e.audio && !e.transcribedAt) {
      out.push({ cle: 'banner.pasTranscrite', params: {}, ton: 'information' })
    }
    out.push({
      cle: nees ? 'banner.actionsNees' : 'banner.aucuneActionNee',
      params: { n: nees },
      ton: nees ? 'calme' : 'information',
    })
  }

  if (isDecision(e)) {
    if (e.meeting) {
      out.push({ cle: 'banner.issueDe', params: { reunion: e.meeting }, ton: 'calme' })
    }
    if (!e.consequences?.trim()) {
      out.push({ cle: 'banner.sansConsequences', params: {}, ton: 'information' })
    }
  }

  if (e.type === 'note') {
    if (e.tags.includes('capture')) {
      out.push({ cle: 'banner.captureNonTriee', params: {}, ton: 'alerte' })
    } else if (!(e as { project?: string }).project) {
      out.push({ cle: 'banner.noteOrpheline', params: {}, ton: 'information' })
    }
  }

  const rang: Record<Ton, number> = { alerte: 0, information: 1, calme: 2 }
  return out.sort((a, b) => rang[a.ton] - rang[b.ton])
}
