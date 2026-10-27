/**
 * Reads a calendar published in iCalendar format.
 *
 * We go through the secret iCal URL that Google and Microsoft can both produce,
 * rather than through their APIs: **no OAuth, no app registration, no admin
 * consent** — precisely the wall that blocked access to Teams.
 *
 * Parsing is left to `ical.js`: line folding, time zones and above all
 * recurrence rules are a nest of bugs one does not write oneself.
 */
import ICAL from 'ical.js'

export interface CalendarEvent {
  /** Stable identifier: the event UID, suffixed with its date for recurrences. */
  id: string
  title: string
  /** Start: `YYYY-MM-DD` for an all-day event, full ISO otherwise. */
  start: string
  end?: string
  allDay: boolean
  lieu?: string
  /** Name of the originating calendar, for display. */
  calendrier: string
}

const localDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`

/** Cap on occurrences per series, a guard against an endless recurrence. */
const MAX_OCCURRENCES = 400

/**
 * Parses an ICS feed and returns the events within a time window.
 *
 * Recurring series are expanded over the requested window only: unbounded, a
 * « every Monday, forever » rule would produce an infinite list.
 */
export function parseIcs(
  ics: string,
  nomCalendrier: string,
  depuis: Date,
  jusqu: Date,
): CalendarEvent[] {
  const root = new ICAL.Component(ICAL.parse(ics))
  const output: CalendarEvent[] = []

  for (const component of root.getAllSubcomponents('vevent')) {
    const evenement = new ICAL.Event(component)
    // Modified occurrences of a series are carried by the series itself.
    if (evenement.isRecurrenceException()) continue

    const allDay = evenement.startDate?.isDate ?? false
    const duration = evenement.duration?.toSeconds() ?? 0

    const add = (start: Date) => {
      const end = duration ? new Date(start.getTime() + duration * 1000) : undefined
      output.push({
        id: `${evenement.uid}@${start.toISOString()}`,
        title: evenement.summary || '(sans titre)',
        start: allDay ? localDay(start) : start.toISOString(),
        end: end ? (allDay ? localDay(end) : end.toISOString()) : undefined,
        allDay,
        lieu: evenement.location || undefined,
        calendrier: nomCalendrier,
      })
    }

    if (!evenement.isRecurring()) {
      const start = evenement.startDate?.toJSDate()
      if (start && start >= depuis && start <= jusqu) add(start)
      continue
    }

    const iterateur = evenement.iterator()
    for (let n = 0; n < MAX_OCCURRENCES; n++) {
      const next = iterateur.next()
      if (!next) break
      const start = next.toJSDate()
      if (start > jusqu) break
      if (start >= depuis) add(start)
    }
  }

  return output.sort((a, b) => a.start.localeCompare(b.start))
}

/**
 * Whether the calendars are stale enough to be fetched again.
 *
 * An ICS subscription is a file downloaded over HTTP: refreshing is cheap but
 * not free, and the upstream only republishes every few minutes anyway. The
 * decision lives here rather than inside a timer so that both triggers — the
 * tick and the window regaining focus — ask the same question.
 *
 * `minutes` at zero disables automatic refresh entirely; the manual button in
 * the agenda keeps working.
 */
export function needsRefresh(
  lastAt: number | null,
  now: number,
  minutes: number,
): boolean {
  if (minutes <= 0) return false
  if (lastAt === null) return true
  return now - lastAt >= minutes * 60_000
}
