import type { Translator } from './i18n'

/**
 * Formats frontmatter values for display.
 *
 * A naive `Array.join()` yields « [object Object] » as soon as a field holds
 * objects — which `milestones` does. So we walk into the structures.
 */

/** A structured field rendered as rows: one per item, with its state if any. */
export interface Ligne {
  text: string
  /** `true`/`false` for a tickable item, `undefined` otherwise. */
  reached?: boolean
}

/**
 * Labels for the displayed keys.
 *
 * Nested fields — a milestone, say — are rendered generically: without this
 * table the code's field name (`due`) would show up as is in a French
 * interface.
 */
const KEY_LABEL: Record<string, string> = {
  due: 'field.due',
  start: 'field.start',
  status: 'field.status',
  project: 'field.project',
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Flattens an object into « key: value », skipping state fields already drawn.
 *
 * The translator is **passed in** rather than imported: that is what keeps this
 * module pure and testable without a catalogue, while still never leaking a
 * code field name — `due` — into the interface.
 */
function objectToText(o: Record<string, unknown>, t: Translator): string {
  const parts = Object.entries(o)
    .filter(([key, v]) => key !== 'reached' && v !== undefined && v !== null && v !== '')
    .map(([key, v]) =>
      key === 'title' || key === 'nom'
        ? String(v)
        : `${KEY_LABEL[key] ? t(KEY_LABEL[key]) : key} ${formatScalar(v, t)}`,
    )
  return parts.join(' · ') || '—'
}

function formatScalar(v: unknown, t: Translator): string {
  if (v === null || v === undefined) return '—'
  if (Array.isArray(v)) return v.map((x) => formatScalar(x, t)).join(', ')
  if (isObject(v)) return objectToText(v, t)
  if (typeof v === 'boolean') return v ? 'oui' : 'non'
  return String(v)
}

/**
 * Renders a frontmatter value as displayable rows.
 *
 * A plain value gives one row; an array of objects gives one per item, with the
 * `reached` state pulled out so it can be drawn as a checkbox.
 */
export function formatField(value: unknown, t: Translator = (c) => c): Ligne[] {
  if (Array.isArray(value)) {
    if (!value.length) return []
    if (value.every((v) => !isObject(v))) {
      return [{ text: value.map((v) => formatScalar(v, t)).join(', ') }]
    }
    return value.map((v) =>
      isObject(v)
        ? {
            text: objectToText(v, t),
            reached: typeof v.reached === 'boolean' ? v.reached : undefined,
          }
        : { text: formatScalar(v, t) },
    )
  }
  if (isObject(value)) return [{ text: objectToText(value, t) }]
  return [{ text: formatScalar(value, t) }]
}
