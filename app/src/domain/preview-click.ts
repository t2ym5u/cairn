/**
 * What a click in the preview means.
 *
 * Four things can want the same click: the checkbox itself, a wikilink, a
 * link leaving the vault, and the task line as a whole. Clicking the line to tick it
 * is a real convenience — the box is a 13-pixel target — but it must never
 * steal a click that was aimed at something else, and that ordering is the
 * whole rule. Pure, so the ordering can be tested without a document.
 */

export interface Click {
  /** The click landed on the checkbox itself. */
  onBox: boolean
  /** It landed on a wikilink — a link inside the vault. */
  onLink: boolean
  /**
   * It landed on a link leaving the vault: an address, a ticket, a dashboard.
   *
   * It is a case of its own because it is not a navigation at all. Letting
   * the browser follow it replaces Cairn with the web page, inside the same
   * window and with no way back: the application has to hand it to the system
   * instead, which is what `ShellPort.ouvrirUrl` is for.
   */
  onExternal: boolean
  /** It landed somewhere inside a task's list item. */
  inTask: boolean
  /**
   * Text is selected.
   *
   * A click that ends a drag-selection is not a click on the line: ticking a
   * task because someone selected its words would be infuriating, and the
   * selection is the only evidence available that this is what happened.
   */
  selecting: boolean
}

export type Intent = 'box' | 'link' | 'external' | 'task' | null

/**
 * Decides, in order of how specific the target is.
 *
 * The checkbox wins over everything, a link wins over the line, and the line
 * only catches what nothing else wanted.
 */
export function clickIntent(c: Click): Intent {
  if (c.onBox) return 'box'
  if (c.onLink) return 'link'
  if (c.onExternal) return 'external'
  if (c.inTask && !c.selecting) return 'task'
  return null
}

/**
 * Schemes the webview resolves for itself: they display something, they do
 * not lead anywhere.
 */
const OWN_SCHEMES = new Set(['asset', 'blob', 'data'])

/**
 * Whether an `href` leaves the vault.
 *
 * A relative path or an anchor stays inside — the preview resolves those
 * itself. Anything carrying a scheme is handed to the system, `javascript:`
 * included: markdown-it refuses to render that one, and were it ever to get
 * through, the safe branch is the one that stops the webview following it.
 */
export function leavesTheVault(href: string | null | undefined): boolean {
  if (!href || href.startsWith('#')) return false
  const scheme = href.match(/^([a-z][\w+.-]*):/i)
  return scheme ? !OWN_SCHEMES.has(scheme[1].toLowerCase()) : false
}
