/**
 * The settings run through the whole interface, so they are provided by
 * injection rather than handed down component by component.
 */
import { inject, provide, type InjectionKey, type Ref } from 'vue'
import { DEFAULTS, type Settings } from '../domain/settings'

const CLE: InjectionKey<Ref<Settings>> = Symbol('reglages')

export const provideSettings = (r: Ref<Settings>): void => provide(CLE, r)

/** Returns the defaults outside a provider, so an isolated component stays testable. */
export function useSettings(): Ref<Settings> {
  const r = inject(CLE, undefined)
  if (r) return r
  return { value: { ...DEFAULTS } } as Ref<Settings>
}
