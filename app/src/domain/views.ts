/**
 * The views the application offers, and their order.
 *
 * They were declared twice — a `MainView` union in `App.vue`, a `View` union
 * and a table in `Sidebar.vue` — so adding one meant editing both and
 * nothing said when only one had been. Now the settings validate against
 * this list too, which a union in a component could not do.
 *
 * Each carries its translation key, not its label: the domain says *which*
 * view, the interface says how to call it. Same rule as the agenda's buckets.
 */
export const MAIN_VIEWS = [
  { key: 'tableau', label: 'sidebar.dashboard' },
  { key: 'review', label: 'sidebar.review' },
  { key: 'agenda', label: 'sidebar.agenda' },
  { key: 'gantt', label: 'sidebar.gantt' },
  { key: 'decisions', label: 'sidebar.decisions' },
  { key: 'recherche', label: 'sidebar.search' },
  { key: 'entretien', label: 'sidebar.housekeeping' },
] as const

export type MainView = (typeof MAIN_VIEWS)[number]['key'] | 'reglages'

export const VIEW_KEYS: readonly string[] = MAIN_VIEWS.map((v) => v.key)
