/**
 * Lecture d'un calendrier publié au format iCalendar.
 *
 * On passe par l'URL iCal secrète que Google et Microsoft savent produire,
 * plutôt que par leurs API : **aucun OAuth, aucune inscription d'application,
 * aucun consentement d'administrateur** — c'est précisément le mur sur lequel
 * butait l'accès à Teams.
 *
 * L'analyse est déléguée à `ical.js` : le pliage de lignes, les fuseaux et
 * surtout les règles de récurrence sont un nid à bugs qu'on n'écrit pas soi-même.
 */
import ICAL from 'ical.js'

export interface EvenementCalendrier {
  /** Identifiant stable : UID de l'événement, suffixé de sa date pour les récurrences. */
  id: string
  title: string
  /** Début, `AAAA-MM-JJ` pour une journée entière, ISO complet sinon. */
  start: string
  fin?: string
  journeeEntiere: boolean
  lieu?: string
  /** Nom du calendrier d'origine, pour l'affichage. */
  calendrier: string
}

const jourLocal = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`

/** Plafond d'occurrences par série, garde-fou contre une récurrence infinie. */
const MAX_OCCURRENCES = 400

/**
 * Analyse un flux ICS et rend les événements d'une fenêtre temporelle.
 *
 * Les séries récurrentes sont développées sur la fenêtre demandée seulement :
 * sans borne, une règle « tous les lundis, sans fin » produirait une liste
 * infinie.
 */
export function analyserIcs(
  ics: string,
  nomCalendrier: string,
  depuis: Date,
  jusqu: Date,
): EvenementCalendrier[] {
  const racine = new ICAL.Component(ICAL.parse(ics))
  const sortie: EvenementCalendrier[] = []

  for (const composant of racine.getAllSubcomponents('vevent')) {
    const evenement = new ICAL.Event(composant)
    // Les occurrences modifiées d'une série sont portées par leur série.
    if (evenement.isRecurrenceException()) continue

    const journeeEntiere = evenement.startDate?.isDate ?? false
    const duree = evenement.duration?.toSeconds() ?? 0

    const ajouter = (start: Date) => {
      const fin = duree ? new Date(start.getTime() + duree * 1000) : undefined
      sortie.push({
        id: `${evenement.uid}@${start.toISOString()}`,
        title: evenement.summary || '(sans titre)',
        start: journeeEntiere ? jourLocal(start) : start.toISOString(),
        fin: fin ? (journeeEntiere ? jourLocal(fin) : fin.toISOString()) : undefined,
        journeeEntiere,
        lieu: evenement.location || undefined,
        calendrier: nomCalendrier,
      })
    }

    if (!evenement.isRecurring()) {
      const start = evenement.startDate?.toJSDate()
      if (start && start >= depuis && start <= jusqu) ajouter(start)
      continue
    }

    const iterateur = evenement.iterator()
    for (let n = 0; n < MAX_OCCURRENCES; n++) {
      const suivante = iterateur.next()
      if (!suivante) break
      const start = suivante.toJSDate()
      if (start > jusqu) break
      if (start >= depuis) ajouter(start)
    }
  }

  return sortie.sort((a, b) => a.start.localeCompare(b.start))
}
