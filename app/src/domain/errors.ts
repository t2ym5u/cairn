/**
 * Errors that reach the user, carrying a key rather than a sentence.
 *
 * An adapter knows **what** went wrong; it does not know the language the
 * interface is running in — and importing a catalogue into an adapter would
 * put a display concern inside the plumbing. So it throws a key and its
 * parameters, and the interface renders it at the moment it shows it.
 *
 * `message` is still filled with the key, so an untranslated log line, a
 * stack trace or a `console.error` stays readable and traceable.
 */
export class DisplayableError extends Error {
  readonly cle: string
  readonly params: Record<string, string | number>

  constructor(cle: string, params: Record<string, string | number> = {}) {
    super(cle)
    this.name = 'DisplayableError'
    this.cle = cle
    this.params = params
  }
}

export type Translation = (
  cle: string,
  params?: Record<string, string | number>,
) => string

/**
 * Turns anything thrown into a sentence.
 *
 * An `DisplayableError` is translated; anything else — a platform error, a
 * plugin's own message — is shown as it comes. Inventing a translation for a
 * message one did not write would be worse than showing it untranslated.
 */
export function messageOf(e: unknown, t: Translation): string {
  if (e instanceof DisplayableError) return t(e.cle, e.params)
  return e instanceof Error ? e.message : String(e)
}
