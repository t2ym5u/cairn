/**
 * Time-based views: what is coming, what was decided, what deserves attention
 * on opening.
 *
 * Pure functions over a snapshot of the vault, like the indicators — the
 * dashboard counts, the agenda places.
 */
import { capturesEnSouffrance, estCapture } from '../features/review/domain/review'
import {
  isActionOpen,
  isAction,
  isDecision,
  isProject,
  isMeeting,
  type Action,
  type Decision,
  type Entity,
  type Meeting,
} from './types'
import type { EvenementCalendrier } from '../features/calendar/domain/calendar'
import { dormantProjects } from './kpi'

/** Local midnight of a timestamp's day. */
const toDay = (ms: number): number => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/**
 * Shifts by a number of **calendar** days.
 *
 * Emphatically not an addition of milliseconds: a week is not always
 * 7 × 86,400,000 ms. Across a daylight-saving change that addition is off by a
 * whole day and tips due dates into the wrong bucket.
 */
const addDays = (ms: number, n: number): number => {
  const d = new Date(ms)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

const dateOf = (iso: string | undefined): number | null => {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isFinite(t) ? toDay(t) : null
}

export type DueBucket = 'retard' | 'aujourdhui' | 'semaine' | 'plus-tard' | 'sans-date'

/**
 * The buckets, named by a translation key rather than by a label.
 *
 * The domain stays free of any display language: it says *which* bucket, the
 * interface says how to call it. That is also what keeps these functions
 * testable without a catalogue.
 */
export const BUCKETS: { key: DueBucket; labelKey: string }[] = [
  { key: 'retard', labelKey: 'bucket.retard' },
  { key: 'aujourdhui', labelKey: 'bucket.aujourdhui' },
  { key: 'semaine', labelKey: 'bucket.semaine' },
  { key: 'plus-tard', labelKey: 'bucket.plus-tard' },
  { key: 'sans-date', labelKey: 'bucket.sans-date' },
]

/** Sorts a date into a bucket, relative to today. */
export function bucket(date: string | undefined, maintenant = Date.now()): DueBucket {
  const day = dateOf(date)
  if (day === null) return 'sans-date'
  const aujourdhui = toDay(maintenant)
  if (day < aujourdhui) return 'retard'
  if (day === aujourdhui) return 'aujourdhui'
  return day <= addDays(aujourdhui, 7) ? 'semaine' : 'plus-tard'
}

export interface AgendaRow {
  entity: Action | Meeting
  date?: string
  bucket: DueBucket
}

export interface AgendaGroup {
  key: DueBucket
  labelKey: string
  rows: AgendaRow[]
}

/**
 * Agenda of open actions and meetings, by bucket.
 *
 * Closed actions are left out: the agenda is for knowing what to do, not for
 * re-reading what is done. Past meetings are left out too, today's aside.
 */
export function agenda(entities: Entity[], maintenant = Date.now()): AgendaGroup[] {
  const rows: AgendaRow[] = []

  for (const e of entities) {
    if (isAction(e)) {
      if (!isActionOpen(e)) continue
      rows.push({ entity: e, date: e.due, bucket: bucket(e.due, maintenant) })
    } else if (isMeeting(e)) {
      const t = bucket(e.date, maintenant)
      // A past meeting is not « overdue »: it took place.
      if (t === 'retard' || t === 'sans-date') continue
      rows.push({ entity: e, date: e.date, bucket: t })
    }
  }

  return BUCKETS.map((t) => ({
    key: t.key,
    labelKey: t.labelKey,
    rows: rows
      .filter((l) => l.bucket === t.key)
      .sort(
        (a, b) =>
          (a.date ?? '').localeCompare(b.date ?? '') ||
          a.entity.title.localeCompare(b.entity.title, 'fr'),
      ),
  })).filter((g) => g.rows.length > 0)
}

/* ------------------------------------------------- vues calendaires */

export const isoDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`

/** Monday of the week containing `d`. Weeks start on Monday here. */
export function mondayOf(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

/** Shifts by a number of calendar days — never by milliseconds. */
export function decaler(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export interface AgendaDay {
  /** `AAAA-MM-JJ`. */
  date: string
  rows: AgendaRow[]
  evenements: EvenementCalendrier[]
}

/**
 * Spreads actions, meetings and calendar events across a run of days.
 *
 * Actions without a due date are left out: a calendar view has nowhere to put
 * them. The list view is what carries those.
 */
export function byDay(
  entities: Entity[],
  evenements: EvenementCalendrier[],
  start: Date,
  nbJours: number,
): AgendaDay[] {
  const vides = (): AgendaDay[] =>
    Array.from({ length: nbJours }, (_, i) => ({
      date: isoDay(decaler(start, i)),
      rows: [],
      evenements: [],
    }))

  const days = vides()
  const par = new Map(days.map((j) => [j.date, j]))

  for (const e of entities) {
    if (isAction(e)) {
      if (!isActionOpen(e) || !e.due) continue
      par.get(e.due.slice(0, 10))?.rows.push({
        entity: e,
        date: e.due,
        bucket: 'sans-date',
      })
    } else if (isMeeting(e)) {
      par.get(e.date.slice(0, 10))?.rows.push({
        entity: e,
        date: e.date,
        bucket: 'sans-date',
      })
    }
  }

  for (const ev of evenements) {
    par.get(ev.start.slice(0, 10))?.evenements.push(ev)
  }

  for (const j of days) {
    j.rows.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
    j.evenements.sort((a, b) => a.start.localeCompare(b.start))
  }
  return days
}

/**
 * A month's grid: six whole weeks starting on a Monday.
 *
 * Always 42 days, even when the month needs fewer — a grid of varying height
 * makes the layout jump from one month to the next.
 */
export function monthGrid(anchor: Date): { start: Date; nbJours: number } {
  const premier = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  return { start: mondayOf(premier), nbJours: 42 }
}

export interface DecisionMonth {
  /** `AAAA-MM`. */
  key: string
  decisions: Decision[]
}

/**
 * Decision log, newest first, grouped by month.
 *
 * This is what one looks for six months later — « what did we decide about
 * this » — and what a folder of free-form notes cannot give back.
 */
export function decisionLog(entities: Entity[], project?: string): DecisionMonth[] {
  const decisions = entities
    .filter(isDecision)
    .filter((d) => !project || d.project === project)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

  const months = new Map<string, Decision[]>()
  for (const d of decisions) {
    const key = (d.date ?? d.created).slice(0, 7)
    months.set(key, [...(months.get(key) ?? []), d])
  }
  return [...months].map(([key, list]) => ({ key, decisions: list }))
}

export type Severity = 'alerte' | 'information'

export interface Signal {
  key: string
  gravite: Severity
  /** Parameters for the `signal.<key>` message. */
  params: Record<string, string | number>
  /** How many items are concerned, for display. */
  nombre: number
}

/**
 * What is worth saying on opening.
 *
 * The indicators already existed; what was missing was the moment they are put
 * in front of you. A signal only shows when it concerns at least one item: an
 * empty digest beats a list of zeroes.
 */
export function resume(
  entities: Entity[],
  maintenant = Date.now(),
  seuilDormant = 30,
  seuilInbox = 3,
): Signal[] {
  const ouvertes = entities.filter(isAction).filter(isActionOpen)
  const byBucket = (t: DueBucket) =>
    ouvertes.filter((a) => bucket(a.due, maintenant) === t)

  const retard = byBucket('retard')
  const aujourdhui = byBucket('aujourdhui')
  const week = byBucket('semaine')
  const dormants = dormantProjects(entities, seuilDormant, maintenant)
  const meetingsToday = entities
    .filter(isMeeting)
    .filter((r) => bucket(r.date, maintenant) === 'aujourdhui')
  const attente = entities.filter(isAction).filter((a) => a.status === 'en-attente')
  const captures = entities.filter(estCapture)
  const languishing = capturesEnSouffrance(entities, seuilInbox, maintenant)
  const noProject = entities.filter(isProject).length === 0

  // Un signal porte sa clé et ses paramètres ; l'accord et la langue sont
  // l'affaire de l'interface, qui seule sait laquelle est active.
  const signals: Signal[] = [
    {
      key: 'retard',
      gravite: 'alerte',
      nombre: retard.length,
      params: { n: retard.length },
    },
    {
      key: 'aujourdhui',
      gravite: 'information',
      nombre: aujourdhui.length,
      params: { n: aujourdhui.length },
    },
    {
      key: 'reunions',
      gravite: 'information',
      nombre: meetingsToday.length,
      params: { n: meetingsToday.length },
    },
    {
      key: 'semaine',
      gravite: 'information',
      nombre: week.length,
      params: { n: week.length },
    },
    {
      key: 'dormants',
      gravite: 'alerte',
      nombre: dormants.length,
      params: { n: dormants.length, jours: seuilDormant },
    },
    /*
     * L'inbox s'aggrave avec le temps : une capture d'hier est normale, une
     * capture de la semaine dernière est une idée qu'on est en train de
     * perdre. C'est la seule gravité variable du résumé, et c'est voulu.
     */
    {
      key: 'inbox',
      gravite: languishing.length ? 'alerte' : 'information',
      nombre: captures.length,
      params: { n: captures.length },
    },
    // Ce qui attend n'est pas une alerte : c'est une relance à envisager.
    {
      key: 'attente',
      gravite: 'information',
      nombre: attente.length,
      params: { n: attente.length },
    },
  ]

  return noProject ? [] : signals.filter((s) => s.nombre > 0)
}
