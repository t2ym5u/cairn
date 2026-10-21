/**
 * The settings run through the whole interface, so they are provided by
 * injection rather than handed down component by component.
 */
import { inject, provide, type InjectionKey, type Ref } from 'vue'
import { DEFAUTS, type Reglages } from '../domain/settings'

const CLE: InjectionKey<Ref<Reglages>> = Symbol('reglages')

export const fournirReglages = (r: Ref<Reglages>): void => provide(CLE, r)

/** Returns the defaults outside a provider, so an isolated component stays testable. */
export function useReglages(): Ref<Reglages> {
  const r = inject(CLE, undefined)
  if (r) return r
  return { value: { ...DEFAUTS } } as Ref<Reglages>
}
