/**
 * Fetching an iCalendar feed.
 *
 * Goes through `plugin-http`, whose client lives on the Rust side: no CORS, and
 * above all the destination is constrained by the capabilities. Allowed hosts
 * are **enumerated**: opening the plugin to the whole web would undo the
 * protection that keeps a compromised dependency from exfiltrating the API key.
 */
import { fetch as fetchTauri } from '@tauri-apps/plugin-http'
import type { CalendrierPort } from '../../../ports'
import { ErreurAffichable } from '../../../domain/errors'

/** Hosts that publish calendars, mirroring the Tauri capabilities. */
export const HOTES_AUTORISES = [
  'calendar.google.com',
  'outlook.office365.com',
  'outlook.office.com',
  'outlook.live.com',
]

export class CalendrierIcs implements CalendrierPort {
  async recuperer(url: string): Promise<string> {
    let hote: string
    try {
      hote = new URL(url).hostname
    } catch {
      throw new ErreurAffichable('erreur.urlCalendrierInvalide', { url })
    }
    if (!HOTES_AUTORISES.includes(hote)) {
      throw new ErreurAffichable('erreur.hoteNonAutorise', {
        hote,
        autorises: HOTES_AUTORISES.join(', '),
      })
    }

    const r = await fetchTauri(url, { method: 'GET' })
    if (!r.ok) {
      throw new ErreurAffichable('erreur.calendrierStatut', { statut: r.status })
    }
    return r.text()
  }
}
