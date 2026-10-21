/**
 * Vues temporelles : ce qui arrive, ce qui a été décidé, ce qui mérite ton
 * attention à l'ouverture.
 *
 * Fonctions pures sur un instantané du coffre, comme les indicateurs — le
 * tableau de bord compte, l'agenda situe.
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
import type { EvenementCalendrier } from './calendrier'
import { projetsDormants } from './kpi'

/** Minuit local du jour d'un horodatage. */
const auJour = (ms: number): number => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/**
 * Décale d'un nombre de jours **calendaires**.
 *
 * Surtout pas une addition de millisecondes : une semaine ne fait pas toujours
 * 7 × 86 400 000 ms. À un changement d'heure, cette addition décale d'un jour
 * entier et fait basculer des échéances dans la mauvaise tranche.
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

/** Classe une date dans une tranche, relativement à aujourd'hui. */
export function tranche(date: string | undefined, maintenant = Date.now()): Echeance {
  const jour = dateDe(date)
  if (jour === null) return 'sans-date'
  const aujourdhui = auJour(maintenant)
  if (jour < aujourdhui) return 'retard'
  if (jour === aujourdhui) return 'aujourdhui'
  return jour <= ajouterJours(aujourdhui, 7) ? 'semaine' : 'plus-tard'
}

export interface LigneAgenda {
  entite: Action | Reunion
  date?: string
  tranche: Echeance
}

export interface GroupeAgenda {
  cle: Echeance
  libelle: string
  lignes: LigneAgenda[]
}

/**
 * Agenda des actions ouvertes et des réunions, par tranche.
 *
 * Les actions closes en sont absentes : l'agenda sert à savoir quoi faire, pas
 * à relire ce qui est fait. Les réunions passées le sont aussi, sauf celles du
 * jour.
 */
export function agenda(entites: Entity[], maintenant = Date.now()): GroupeAgenda[] {
  const lignes: LigneAgenda[] = []

  for (const e of entites) {
    if (isAction(e)) {
      if (!isActionOpen(e)) continue
      lignes.push({ entite: e, date: e.due, tranche: tranche(e.due, maintenant) })
    } else if (isMeeting(e)) {
      const t = tranche(e.date, maintenant)
      // Une réunion passée n'est pas « en retard » : elle a eu lieu.
      if (t === 'retard' || t === 'sans-date') continue
      lignes.push({ entite: e, date: e.date, tranche: t })
    }
  }

  return TRANCHES.map((t) => ({
    cle: t.cle,
    libelle: t.libelle,
    lignes: lignes
      .filter((l) => l.tranche === t.cle)
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.entite.titre.localeCompare(b.entite.titre, 'fr')),
  })).filter((g) => g.lignes.length > 0)
}

/* ------------------------------------------------- vues calendaires */

export const jourIso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`

/** Lundi de la semaine contenant `d`. La semaine commence le lundi. */
export function lundiDe(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

/** Décale d'un nombre de jours calendaires — jamais en millisecondes. */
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
 * Répartit actions, réunions et événements de calendrier sur une suite de jours.
 *
 * Les actions sans échéance en sont absentes : une vue calendaire ne sait pas
 * où les poser. C'est la vue en liste qui les porte.
 */
export function parJour(
  entites: Entite[],
  evenements: EvenementCalendrier[],
  debut: Date,
  nbJours: number,
): JourAgenda[] {
  const vides = (): JourAgenda[] =>
    Array.from({ length: nbJours }, (_, i) => ({
      date: jourIso(decaler(debut, i)),
      lignes: [],
      evenements: [],
    }))

  const jours = vides()
  const par = new Map(jours.map((j) => [j.date, j]))

  for (const e of entites) {
    if (estAction(e)) {
      if (!actionOuverte(e) || !e.echeance) continue
      par.get(e.echeance.slice(0, 10))?.lignes.push({
        entite: e,
        date: e.echeance,
        tranche: 'sans-date',
      })
    } else if (estReunion(e)) {
      par.get(e.date.slice(0, 10))?.lignes.push({
        entite: e,
        date: e.date,
        tranche: 'sans-date',
      })
    }
  }

  for (const ev of evenements) {
    par.get(ev.debut.slice(0, 10))?.evenements.push(ev)
  }

  for (const j of jours) {
    j.lignes.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
    j.evenements.sort((a, b) => a.debut.localeCompare(b.debut))
  }
  return jours
}

/**
 * Grille d'un mois : six semaines entières commençant un lundi.
 *
 * Toujours 42 jours, même si le mois en occupe moins — une grille de hauteur
 * variable fait sauter la mise en page d'un mois à l'autre.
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
 * Journal des décisions, du plus récent au plus ancien, groupé par mois.
 *
 * C'est ce qu'on cherche six mois plus tard — « qu'est-ce qu'on avait décidé
 * sur ce sujet » — et ce qu'un dossier de notes libres ne sait pas rendre.
 */
export function journalDecisions(entites: Entite[], projet?: string): MoisDecisions[] {
  const decisions = entites
    .filter(estDecision)
    .filter((d) => !projet || d.projet === projet)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

  const mois = new Map<string, Decision[]>()
  for (const d of decisions) {
    const cle = (d.date ?? d.cree).slice(0, 7)
    mois.set(cle, [...(mois.get(cle) ?? []), d])
  }
  return [...mois].map(([cle, liste]) => ({ cle, decisions: liste }))
}

export type Gravite = 'alerte' | 'information'

export interface Signal {
  cle: string
  gravite: Gravite
  texte: string
  /** Nombre d'éléments concernés, pour l'affichage. */
  nombre: number
}

/**
 * Ce qui mérite d'être dit à l'ouverture.
 *
 * Les indicateurs existaient déjà ; il manquait le moment où ils te sont
 * présentés. Un signal n'apparaît que s'il porte sur au moins un élément :
 * un résumé vide vaut mieux qu'une liste de zéros.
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
