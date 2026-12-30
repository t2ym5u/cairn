/**
 * The calendars shown in the agenda, and today's date — kept current by the
 * same tick.
 */
import { onBeforeUnmount, ref, watch, type Ref, type ShallowRef } from 'vue'
import { isoDay } from '../../domain/agenda'
import { messageOf } from '../../domain/errors'
import type { Translator } from '../../domain/i18n'
import type { Settings } from '../../domain/settings'
import {
  needsRefresh,
  parseIcs,
  type CalendarEvent,
} from '../../features/calendar/domain/calendar'
import type { Platform } from '../../ports'
import { provideToday } from '../today-context'

export function useCalendars(
  platform: ShallowRef<Platform | undefined>,
  settings: Ref<Settings>,
  t: Translator,
) {
  const calendarEvents = ref<CalendarEvent[]>([])
  const calendarErrors = ref<string[]>([])
  /** Epoch of the last successful fetch, shown in the agenda. */
  const calendarLoaded = ref<number | null>(null)

  /**
   * Fetches the active calendars over a two-month window.
   *
   * One failing calendar does not stop the others: its error is collected
   * separately and shown in the agenda, where it is useful.
   */
  async function refreshCalendars() {
    const p = platform.value
    if (!p) return
    const activeOnes = settings.value.calendriers.filter((c) => c.active && c.url)
    if (!activeOnes.length) {
      calendarEvents.value = []
      calendarErrors.value = []
      return
    }

    const depuis = new Date()
    depuis.setDate(depuis.getDate() - 7)
    const jusqu = new Date()
    jusqu.setMonth(jusqu.getMonth() + 2)

    const all: CalendarEvent[] = []
    const errors: string[] = []
    for (const c of activeOnes) {
      try {
        all.push(...parseIcs(await p.calendrier.recuperer(c.url), c.name, depuis, jusqu))
      } catch (e) {
        errors.push(`${c.name} : ${messageOf(e, t)}`)
      }
    }
    calendarEvents.value = all
    calendarErrors.value = errors
    calendarLoaded.value = Date.now()
  }

  /**
   * Today, re-read by the tick below.
   *
   * Without it, an application left open for a week keeps answering the
   * question it was asked on the first day: `Date.now()` read inside a
   * `computed` is not a dependency, so nothing ever invalidates it.
   */
  const today = ref(isoDay(new Date()))
  provideToday(today)

  /**
   * Keeps the agenda current without asking for it.
   *
   * Two triggers, one rule: a minute tick, and the window regaining focus. The
   * second matters more in practice — one comes back to the application after
   * a meeting was moved, and the agenda should already know.
   */
  function mayNeedRefresh() {
    const jour = isoDay(new Date())
    if (jour !== today.value) today.value = jour
    if (
      needsRefresh(calendarLoaded.value, Date.now(), settings.value.calendrierMinutes)
    ) {
      void refreshCalendars()
    }
  }

  const tic = setInterval(mayNeedRefresh, 60_000)
  const auRetour = () => {
    if (document.visibilityState === 'visible') mayNeedRefresh()
  }
  document.addEventListener('visibilitychange', auRetour)
  window.addEventListener('focus', mayNeedRefresh)
  onBeforeUnmount(() => {
    clearInterval(tic)
    document.removeEventListener('visibilitychange', auRetour)
    window.removeEventListener('focus', mayNeedRefresh)
  })

  watch(
    () => settings.value.calendriers,
    () => void refreshCalendars(),
    { deep: true },
  )

  return { calendarEvents, calendarErrors, calendarLoaded, refreshCalendars }
}
