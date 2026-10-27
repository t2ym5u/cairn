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
import { projetsDormants } from './kpi'

/** Local midnight of a timestamp's day. */
const auJour = (ms: number): number => {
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
const ajouterJours = (ms: number, n: number): number => {
  const d = new Date(ms)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

const dateDe = (iso: string | undefined): number | null => {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isFinite(t) ? auJour(t) : null
}

export type Echeance = 'retard' | 'aujourdhui' | 'semaine' | 'plus-tard' | 'sans-date'

/**
 * The buckets, named by a translation key rather than by a label.
 *
 * The domain stays free of any display language: it says *which* bucket, the
 * interface says how to call it. That is also what keeps these functions
 * testable without a catalogue.
 */
export const TRANCHES: { key: Echeance; labelKey: string }[] = [
  { key: 'retard', labelKey: 'tranche.retard' },
  { key: 'aujourdhui', labelKey: 'tranche.aujourdhui' },
  { key: 'semaine', labelKey: 'tranche.semaine' },
  { key: 'plus-tard', labelKey: 'tranche.plus-tard' },
  { key: 'sans-date', labelKey: 'tranche.sans-date' },
]

/** Sorts a date into a bucket, relative to today. */
export function tranche(date: string | undefined, maintenant = Date.now()): Echeance {
  const day = dateDe(date)
  if (day === null) return 'sans-date'
  const aujourdhui = auJour(maintenant)
  if (day < aujourdhui) return 'retard'
  if (day === aujourdhui) return 'aujourdhui'
  return day <= ajouterJours(aujourdhui, 7) ? 'semaine' : 'plus-tard'
}

export interface LigneAgenda {
  entity: Action | Meeting
  date?: string
  tranche: Echeance
}

export interface GroupeAgenda {
  key: Echeance
  labelKey: string
  rows: LigneAgenda[]
}

/**
 * Agenda of open actions and meetings, by bucket.
 *
 * Closed actions are left out: the agenda is for knowing what to do, not for
 * re-reading what is done. Past meetings are left out too, today's aside.
 */
export function agenda(entities: Entity[], maintenant = Date.now()): GroupeAgenda[] {
  const rows: LigneAgenda[] = []

  for (const e of entities) {
    if (isAction(e)) {
      if (!isActionOpen(e)) continue
      rows.push({ entity: e, date: e.due, tranche: tranche(e.due, maintenant) })
    } else if (isMeeting(e)) {
      const t = tranche(e.date, maintenant)
      // A past meeting is not « overdue »: it took place.
      if (t === 'retard' || t === 'sans-date') continue
      rows.push({ entity: e, date: e.date, tranche: t })
    }
  }

  return TRANCHES.map((t) => ({
    key: t.key,
    labelKey: t.labelKey,
    rows: rows
      .filter((l) => l.tranche === t.key)
      .sort(
        (a, b) =>
          (a.date ?? '').localeCompare(b.date ?? '') ||
          a.entity.title.localeCompare(b.entity.title, 'fr'),
      ),
  })).filter((g) => g.rows.length > 0)
}

/* ------------------------------------------------- vues calendaires */

export const jourIso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`

/** Monday of the week containing `d`. Weeks start on Monday here. */
export function lundiDe(d: Date): Date {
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

export interface JourAgenda {
  /** `AAAA-MM-JJ`. */
  date: string
  rows: LigneAgenda[]
  evenements: EvenementCalendrier[]
}

/**
 * Spreads actions, meetings and calendar events across a run of days.
 *
 * Actions without a due date are left out: a calendar view has nowhere to put
 * them. The list view is what carries those.
 */
export function parJour(
  entities: Entity[],
  evenements: EvenementCalendrier[],
  start: Date,
  nbJours: number,
): JourAgenda[] {
  const vides = (): JourAgenda[] =>
    Array.from({ length: nbJours }, (_, i) => ({
      date: jourIso(decaler(start, i)),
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
        tranche: 'sans-date',
      })
    } else if (isMeeting(e)) {
      par.get(e.date.slice(0, 10))?.rows.push({
        entity: e,
        date: e.date,
        tranche: 'sans-date',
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
export function grilleMois(anchor: Date): { start: Date; nbJours: number } {
  const premier = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  return { start: lundiDe(premier), nbJours: 42 }
}

export interface MoisDecisions {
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
export function journalDecisions(entities: Entity[], project?: string): MoisDecisions[] {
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

export type Gravite = 'alerte' | 'information'

export interface Signal {
  key: string
  gravite: Gravite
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
  const parTranche = (t: Echeance) =>
    ouvertes.filter((a) => tranche(a.due, maintenant) === t)

  const retard = parTranche('retard')
  const aujourdhui = parTranche('aujourdhui')
  const week = parTranche('semaine')
  const dormants = projetsDormants(entities, seuilDormant, maintenant)
  const reunionsDuJour = entities
    .filter(isMeeting)
    .filter((r) => tranche(r.date, maintenant) === 'aujourdhui')
  const attente = entities.filter(isAction).filter((a) => a.status === 'en-attente')
  const captures = entities.filter(estCapture)
  const souffrance = capturesEnSouffrance(entities, seuilInbox, maintenant)
  const sansProjet = entities.filter(isProject).length === 0

  // Un signal porte sa clé et ses paramètres ; l'accord et la langue sont
  // l'affaire de l'interface, qui seule sait laquelle est active.
  const signaux: Signal[] = [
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
      nombre: reunionsDuJour.length,
      params: { n: reunionsDuJour.length },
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
      gravite: souffrance.length ? 'alerte' : 'information',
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

  return sansProjet ? [] : signaux.filter((s) => s.nombre > 0)
}
