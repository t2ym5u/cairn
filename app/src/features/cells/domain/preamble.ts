/**
 * What a code cell sees before its own first line.
 *
 * A cell runs in a fresh Deno process with no network and no disk (ADR-0003),
 * so everything it works on has to be handed to it up front. Two sources:
 *
 * - `hub` — the results of the queries declared at the head of the cell;
 * - `vars` — plain values, from the vault's settings, the note's own
 *   frontmatter, and whatever an earlier cell of the same note assigned.
 *
 * **`vars` is configuration, not a safe place for secrets.** Note variables
 * live in a Markdown file, which is usually under Git; vault variables live in
 * the application's settings, which are not versioned but are stored in clear.
 * A real secret belongs in the Keychain, the way the API key does.
 */

import { MARKER } from './emitted'

/** Values usable in a cell. Anything JSON can carry. */
export type Variables = Record<string, unknown>

/**
 * Merges the three scopes.
 *
 * The note wins over the vault: a note that sets `env: staging` means it, and
 * the global default is what it is overriding. What a cell computed wins over
 * both, for the same reason one line down — a value just calculated is more
 * recent than the configuration it was calculated from.
 */
export const mergeVariables = (
  vault: Variables | undefined,
  note: Variables | undefined,
  run: Variables | undefined = undefined,
): Variables => ({ ...(vault ?? {}), ...(note ?? {}), ...(run ?? {}) })

/**
 * `vars`, as the cell sees it: readable, and now writable.
 *
 * A proxy rather than a plain object, because an assignment has to be
 * noticed. `vars.total = 42` in one cell is meant to reach the next one, and
 * the process it runs in is gone a millisecond later — so the setter prints
 * the value on the only channel out, where `readEmitted` picks it back up.
 *
 * **One line, deliberately.** Every line here shifts the cell's own, and with
 * it the line numbers of any stack trace. Long is a small price for that.
 *
 * A value JSON cannot carry — a function, a cycle — is kept inside the cell
 * and said so on stderr. Refusing the assignment outright would break code
 * that only ever meant to use the name locally.
 */
const proxy = (vars: Variables, marker: string): string =>
  `const vars = new Proxy(${JSON.stringify(vars)} as Record<string, any>, { set: (cible, nom, valeur) => { cible[nom as string] = valeur; try { if (JSON.stringify(valeur) === undefined) throw new Error('non sérialisable'); console.log(${JSON.stringify(marker)} + JSON.stringify({ name: String(nom), value: valeur })); } catch { console.error('vars.' + String(nom) + ' : valeur non transmissible, gardée dans cette cellule.'); } return true; } });`

/**
 * Builds the prelude injected ahead of the cell.
 *
 * `hub` is declared only when there is something to declare. `vars` always
 * is, which is new: it used to be skipped when empty, to spare the cell a
 * line of offset. It can no longer be — a cell with no variable to read may
 * still have one to write, and the proxy is the way out.
 */
export function preamble(hub: Variables, vars: Variables): string {
  const rows: string[] = []
  if (Object.keys(hub).length) {
    rows.push(`const hub = ${JSON.stringify(hub)} as Record<string, any>;`)
  }
  rows.push(proxy(vars, MARKER))
  return `${rows.join('\n')}\n`
}

/** Number of injected lines, to map a reported line back to the cell's own. */
export const injectedLines = (prelude: string): number =>
  prelude ? prelude.split('\n').length - 1 : 0
