/**
 * The core's interface, as a feature's components may use it (ADR-0017).
 *
 * The other half of `api.ts`: what needs Vue. A feature's `ui/` imports from
 * here; its `domain/` may not, and `architecture.test.ts` says so.
 */

// The reader's language, and their settings.
export { useLocale, useT } from '../ui/i18n-context'
export { useSettings } from '../ui/settings-context'

// A panel closes as every panel does: Escape, or a click beside it.
export { useDismiss } from '../ui/dismiss'

// Shared components.
export { default as GanttChart } from '../ui/GanttChart.vue'
