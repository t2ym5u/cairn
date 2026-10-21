/**
 * Récupération d'un flux iCalendar.
 *
 * Passe par `plugin-http`, dont le client vit côté Rust : pas de CORS, et
 * surtout la destination est contrainte par les capacités. Les hôtes autorisés
 * sont **énumérés** : ouvrir le plugin à tout le web annulerait la protection
 * qui empêche une dépendance compromise d'exfiltrer la clé d'API.
 */
import { fetch as fetchTauri } from '@tauri-apps/plugin-http'
import type { CalendrierPort } from '../../ports'

/** Hôtes publiant des calendriers, en miroir des capacités Tauri. */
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
      throw new Error(`URL de calendrier invalide : ${url}`)
    }
    if (!HOTES_AUTORISES.includes(hote)) {
      throw new Error(
        `Hôte non autorisé : ${hote}.\nAutorisés : ${HOTES_AUTORISES.join(', ')}.`,
      )
    }

    const r = await fetchTauri(url, { method: 'GET' })
    if (!r.ok) {
      throw new Error(
        `Le calendrier a répondu ${r.status}. Vérifier que l'URL secrète est toujours valide.`,
      )
    }
    return r.text()
  }
}
