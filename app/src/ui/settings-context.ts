/**
 * Les réglages traversent toute l'interface : on les fournit par injection
 * plutôt que de les faire descendre de composant en composant.
 */
import { inject, provide, type InjectionKey, type Ref } from 'vue'
import { DEFAUTS, type Reglages } from '../domain/settings'

const CLE: InjectionKey<Ref<Reglages>> = Symbol('reglages')

export const fournirReglages = (r: Ref<Reglages>): void => provide(CLE, r)

/** Rend les défauts hors contexte, afin qu'un composant isolé reste testable. */
export function useReglages(): Ref<Reglages> {
  const r = inject(CLE, undefined)
  if (r) return r
  return { value: { ...DEFAUTS } } as Ref<Reglages>
}
