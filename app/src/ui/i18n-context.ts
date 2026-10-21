/**
 * The translator runs through the whole interface, so it is provided by
 * injection rather than handed down component by component — same reasoning as
 * `settings-context.ts`.
 *
 * `useT()` returns a **stable function that reads the ref on each call**, not a
 * destructured snapshot: a destructured `t` would keep translating in the old
 * language after a switch, which is exactly the bug one does not notice until
 * someone changes the setting.
 *
 * This module imports only the core catalogue. The features' own catalogues
 * are merged in `src/i18n/index.ts`, which the application root provides —
 * importing them here would close an import cycle through the register.
 */
import { computed, inject, provide, type InjectionKey, type Ref } from 'vue'
import {
  LOCALE_SECOURS,
  traducteur,
  type Locale,
  type Traducteur,
} from '../domain/i18n'
import fr from '../i18n/fr'

export interface ContexteI18n {
  t: Traducteur
  locale: Locale
}

const CLE: InjectionKey<Ref<ContexteI18n>> = Symbol('i18n')

export const fournirI18n = (c: Ref<ContexteI18n>): void => provide(CLE, c)

/** The translator. Falls back to the reference catalogue outside a provider. */
export function useT(): Traducteur {
  const c = inject(CLE, undefined)
  if (!c) return traducteur(fr, fr, LOCALE_SECOURS)
  return (cle, params) => c.value.t(cle, params)
}

/** The active language, for anything formatting a date or a number. */
export function useLocale(): Ref<Locale> {
  const c = inject(CLE, undefined)
  return computed(() => c?.value.locale ?? LOCALE_SECOURS)
}
