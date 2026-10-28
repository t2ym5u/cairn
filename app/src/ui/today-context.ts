/**
 * Today, as a value the interface can react to.
 *
 * `Date.now()` inside a `computed` is not a dependency: Vue re-evaluates when
 * something reactive changes, and the clock is not reactive. An application
 * left open therefore keeps the answer it computed when it was opened — the
 * review stays « not due » for days, the overdue counts stay yesterday's, and
 * nothing on screen suggests they are stale.
 *
 * This ref carries the current day and changes only when the day does, so a
 * `computed` that reads it is recomputed once at midnight rather than every
 * minute.
 */
import { inject, provide, ref, type InjectionKey, type Ref } from 'vue'
import { isoDay } from '../domain/agenda'

const CLE: InjectionKey<Ref<string>> = Symbol('aujourdhui')

export const provideToday = (r: Ref<string>): void => provide(CLE, r)

/** Falls back on a fixed value outside a provider, so a component stays testable. */
export function useToday(): Ref<string> {
  return inject(CLE, undefined) ?? ref(isoDay(new Date()))
}
