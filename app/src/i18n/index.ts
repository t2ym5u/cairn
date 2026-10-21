/**
 * Assembles the catalogue actually handed to the interface.
 *
 * The core's messages, plus **every registered feature's own**. A feature owns
 * its strings the way it owns its domain and its adapters: removing it takes
 * them with it, and a third-party plugin could ship its own without this file
 * changing.
 *
 * Imported by the application root only. `ui/i18n-context.ts` deliberately
 * imports the core catalogue alone — reaching for this one there would close
 * an import cycle through the register.
 */
import { FONCTIONNALITES } from '../features'
import type { Locale, Messages } from '../domain/i18n'
import coreEn from './en'
import coreFr from './fr'

const NOYAU: Record<Locale, Messages> = { fr: coreFr, en: coreEn }

/**
 * A feature's catalogue overriding a core key would be a silent hijack, so the
 * core wins. The architecture test makes the case impossible anyway by
 * requiring a feature's keys to be namespaced under its id.
 */
export function catalogue(locale: Locale): Messages {
  const messages: Messages = {}
  for (const f of FONCTIONNALITES) Object.assign(messages, f.messages?.[locale])
  return { ...messages, ...NOYAU[locale] }
}
