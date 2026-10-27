/**
 * Fetching an iCalendar feed.
 *
 * Goes through `plugin-http`, whose client lives on the Rust side: no CORS, and
 * above all the destination is constrained by the capabilities. Allowed hosts
 * are **enumerated**: opening the plugin to the whole web would undo the
 * protection that keeps a compromised dependency from exfiltrating the API key.
 */
import { fetch as fetchTauri } from '@tauri-apps/plugin-http'
import type { CalendarPort } from '../../../ports'
import { DisplayableError } from '../../../domain/errors'

/** Hosts that publish calendars, mirroring the Tauri capabilities. */
export const ALLOWED_HOSTS = [
  'calendar.google.com',
  'outlook.office365.com',
  'outlook.office.com',
  'outlook.live.com',
]

export class IcsCalendar implements CalendarPort {
  async recuperer(url: string): Promise<string> {
    let hote: string
    try {
      hote = new URL(url).hostname
    } catch {
      throw new DisplayableError('erreur.urlCalendrierInvalide', { url })
    }
    if (!ALLOWED_HOSTS.includes(hote)) {
      throw new DisplayableError('erreur.hoteNonAutorise', {
        hote,
        autorises: ALLOWED_HOSTS.join(', '),
      })
    }

    const r = await fetchTauri(url, { method: 'GET' })
    if (!r.ok) {
      throw new DisplayableError('erreur.calendrierStatut', { statut: r.status })
    }
    return r.text()
  }
}
