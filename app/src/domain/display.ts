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
const LIBELLE_CLE: Record<string, string> = {
  due: 'échéance',
  start: 'début',
  status: 'statut',
  project: 'projet',
}

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Flattens an object into « key: value », skipping state fields already drawn. */
function objetEnTexte(o: Record<string, unknown>): string {
  const parts = Object.entries(o)
    .filter(([key, v]) => key !== 'reached' && v !== undefined && v !== null && v !== '')
    .map(([key, v]) =>
      key === 'title' || key === 'nom'
        ? String(v)
        : `${LIBELLE_CLE[key] ?? key} ${formaterScalaire(v)}`,
    )
  return parts.join(' · ') || '—'
}

function formaterScalaire(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (Array.isArray(v)) return v.map(formaterScalaire).join(', ')
  if (estObjet(v)) return objetEnTexte(v)
  if (typeof v === 'boolean') return v ? 'oui' : 'non'
  return String(v)
}

/**
 * Renders a frontmatter value as displayable rows.
 *
 * A plain value gives one row; an array of objects gives one per item, with the
 * `reached` state pulled out so it can be drawn as a checkbox.
 */
export function formaterChamp(value: unknown): Ligne[] {
  if (Array.isArray(value)) {
    if (!value.length) return []
    if (value.every((v) => !estObjet(v))) {
      return [{ text: value.map(formaterScalaire).join(', ') }]
    }
    return value.map((v) =>
      estObjet(v)
        ? { text: objetEnTexte(v), reached: typeof v.reached === 'boolean' ? v.reached : undefined }
        : { text: formaterScalaire(v) },
    )
  }
  if (estObjet(value)) return [{ text: objetEnTexte(value) }]
  return [{ text: formaterScalaire(value) }]
}
