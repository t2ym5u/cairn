/**
 * Time-based views: what is coming, what was decided, what deserves attention
 * on opening.
 *
 * Pure functions over a snapshot of the vault, like the indicators — the
 * dashboard counts, the agenda places.
 */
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
import type { EvenementCalendrier } from './calendar'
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

export const TRANCHES: { cle: Echeance; libelle: string }[] = [
  { cle: 'retard', libelle: 'En retard' },
  { cle: 'aujourdhui', libelle: "Aujourd'hui" },
  { cle: 'semaine', libelle: 'Cette semaine' },
  { cle: 'plus-tard', libelle: 'Plus tard' },
  { cle: 'sans-date', libelle: 'Sans échéance' },
]

/** Sorts a date into a bucket, relative to today. */
export function tranche(date: string | undefined, maintenant = Date.now()): Echeance {
  const jour = dateDe(date)
  if (jour === null) return 'sans-date'
  const aujourdhui = auJour(maintenant)
  if (jour < aujourdhui) return 'retard'
  if (jour === aujourdhui) return 'aujourdhui'
  return jour <= ajouterJours(aujourdhui, 7) ? 'semaine' : 'plus-tard'
}

export interface LigneAgenda {
  entite: Action | Meeting
  date?: string
  tranche: Echeance
}

export interface GroupeAgenda {
  cle: Echeance
  libelle: string
  lignes: LigneAgenda[]
}

/**
 * Agenda of open actions and meetings, by bucket.
 *
 * Closed actions are left out: the agenda is for knowing what to do, not for
 * re-reading what is done. Past meetings are left out too, today's aside.
 */
export function agenda(entites: Entity[], maintenant = Date.now()): GroupeAgenda[] {
  const lignes: LigneAgenda[] = []

  for (const e of entites) {
    if (isAction(e)) {
      if (!isActionOpen(e)) continue
      lignes.push({ entite: e, date: e.due, tranche: tranche(e.due, maintenant) })
    } else if (isMeeting(e)) {
      const t = tranche(e.date, maintenant)
      // A past meeting is not « overdue »: it took place.
      if (t === 'retard' || t === 'sans-date') continue
      lignes.push({ entite: e, date: e.date, tranche: t })
    }
  }

  return TRANCHES.map((t) => ({
    cle: t.cle,
    libelle: t.libelle,
    lignes: lignes
      .filter((l) => l.tranche === t.cle)
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.entite.title.localeCompare(b.entite.title, 'fr')),
  })).filter((g) => g.lignes.length > 0)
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
  lignes: LigneAgenda[]
  evenements: EvenementCalendrier[]
}

/**
 * Spreads actions, meetings and calendar events across a run of days.
 *
 * Actions without a due date are left out: a calendar view has nowhere to put
 * them. The list view is what carries those.
 */
export function parJour(
  entites: Entity[],
  evenements: EvenementCalendrier[],
  start: Date,
  nbJours: number,
): JourAgenda[] {
  const vides = (): JourAgenda[] =>
    Array.from({ length: nbJours }, (_, i) => ({
      date: jourIso(decaler(start, i)),
      lignes: [],
      evenements: [],
    }))

  const jours = vides()
  const par = new Map(jours.map((j) => [j.date, j]))

  for (const e of entites) {
    if (isAction(e)) {
      if (!isActionOpen(e) || !e.due) continue
      par.get(e.due.slice(0, 10))?.lignes.push({
        entite: e,
        date: e.due,
        tranche: 'sans-date',
      })
    } else if (isMeeting(e)) {
      par.get(e.date.slice(0, 10))?.lignes.push({
        entite: e,
        date: e.date,
        tranche: 'sans-date',
      })
    }
  }

  for (const ev of evenements) {
    par.get(ev.start.slice(0, 10))?.evenements.push(ev)
  }

  for (const j of jours) {
    j.lignes.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
    j.evenements.sort((a, b) => a.start.localeCompare(b.start))
  }
  return jours
}

/**
 * A month's grid: six whole weeks starting on a Monday.
 *
 * Always 42 days, even when the month needs fewer — a grid of varying height
 * makes the layout jump from one month to the next.
 */
export function grilleMois(ancre: Date): { start: Date; nbJours: number } {
  const premier = new Date(ancre.getFullYear(), ancre.getMonth(), 1)
  return { start: lundiDe(premier), nbJours: 42 }
}

export interface MoisDecisions {
  /** `AAAA-MM`. */
  cle: string
  decisions: Decision[]
}

/**
 * Decision log, newest first, grouped by month.
 *
 * This is what one looks for six months later — « what did we decide about
 * this » — and what a folder of free-form notes cannot give back.
 */
export function journalDecisions(entites: Entity[], project?: string): MoisDecisions[] {
  const decisions = entites
    .filter(isDecision)
    .filter((d) => !project || d.project === project)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

  const mois = new Map<string, Decision[]>()
  for (const d of decisions) {
    const cle = (d.date ?? d.created).slice(0, 7)
    mois.set(cle, [...(mois.get(cle) ?? []), d])
  }
  return [...mois].map(([cle, liste]) => ({ cle, decisions: liste }))
}

export type Gravite = 'alerte' | 'information'

export interface Signal {
  cle: string
  gravite: Gravite
  texte: string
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
  entites: Entity[],
  maintenant = Date.now(),
  seuilDormant = 30,
): Signal[] {
  const ouvertes = entites.filter(isAction).filter(isActionOpen)
  const parTranche = (t: Echeance) =>
    ouvertes.filter((a) => tranche(a.due, maintenant) === t)

  const retard = parTranche('retard')
  const aujourdhui = parTranche('aujourdhui')
  const semaine = parTranche('semaine')
  const dormants = projetsDormants(entites, seuilDormant, maintenant)
  const reunionsDuJour = entites
    .filter(isMeeting)
    .filter((r) => tranche(r.date, maintenant) === 'aujourdhui')
  const sansProjet = entites.filter(isProject).length === 0

  const signaux: Signal[] = [
    { cle: 'retard', gravite: 'alerte', nombre: retard.length,
      texte: `${retard.length} action${retard.length > 1 ? 's' : ''} en retard` },
    { cle: 'aujourdhui', gravite: 'information', nombre: aujourdhui.length,
      texte: `${aujourdhui.length} action${aujourdhui.length > 1 ? 's' : ''} à faire aujourd'hui` },
    { cle: 'reunions', gravite: 'information', nombre: reunionsDuJour.length,
      texte: `${reunionsDuJour.length} réunion${reunionsDuJour.length > 1 ? 's' : ''} aujourd'hui` },
    { cle: 'semaine', gravite: 'information', nombre: semaine.length,
      texte: `${semaine.length} action${semaine.length > 1 ? 's' : ''} cette semaine` },
    { cle: 'dormants', gravite: 'alerte', nombre: dormants.length,
      texte: `${dormants.length} projet${dormants.length > 1 ? 's' : ''} sans activité depuis ${seuilDormant} jours` },
  ]

  return sansProjet ? [] : signaux.filter((s) => s.nombre > 0)
}
