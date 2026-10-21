/**
 * What a code cell sees before its own first line.
 *
 * A cell runs in a fresh Deno process with no network and no disk (ADR-0003),
 * so everything it works on has to be handed to it up front. Two sources:
 *
 * - `hub` — the results of the queries declared at the head of the cell;
 * - `vars` — plain values, from the vault's settings and the note's own
 *   frontmatter.
 *
 * **`vars` is configuration, not a safe place for secrets.** Note variables
 * live in a Markdown file, which is usually under Git; vault variables live in
 * the application's settings, which are not versioned but are stored in clear.
 * A real secret belongs in the Keychain, the way the API key does.
 */

/** Values usable in a cell. Anything JSON can carry. */
export type Variables = Record<string, unknown>

/**
 * Merges the two scopes.
 *
 * The note wins over the vault: a note that sets `env: staging` means it, and
 * the global default is what it is overriding.
 */
export const fusionnerVariables = (
  coffre: Variables | undefined,
  note: Variables | undefined,
): Variables => ({ ...(coffre ?? {}), ...(note ?? {}) })

/**
 * Builds the prelude injected ahead of the cell.
 *
 * Nothing is declared when there is nothing to declare: an empty `const vars`
 * would shift every line of the cell for no reason, and the line numbers a
 * stack trace reports with it.
 */
export function preambule(hub: Variables, vars: Variables): string {
  const rows: string[] = []
  if (Object.keys(hub).length) {
    rows.push(`const hub = ${JSON.stringify(hub)} as Record<string, any>;`)
  }
  if (Object.keys(vars).length) {
    rows.push(`const vars = ${JSON.stringify(vars)} as Record<string, any>;`)
  }
  return rows.length ? `${rows.join('\n')}\n` : ''
}

/** Number of injected lines, to map a reported line back to the cell's own. */
export const lignesInjectees = (prelude: string): number =>
  prelude ? prelude.split('\n').length - 1 : 0
