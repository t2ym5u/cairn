/**
 * Turning the paths the interface holds into paths the system can open.
 *
 * The interface speaks in three dialects: a note's identifier is relative to
 * the vault, a repository is written `~/code/app`, and a document may be
 * absolute. The system speaks one. Handed a relative path, the opener resolves
 * it against the process's working directory — in development that is
 * `src-tauri/`, in the bundle it is `/` — so « open this note in its default
 * application » found nothing, every time, without saying so.
 */

export interface Roots {
  home: string
  /** The open vault, or `null` before one is chosen. */
  vault: string | null
}

const join = (base: string, rest: string): string =>
  `${base.replace(/\/+$/, '')}/${rest.replace(/^\/+/, '')}`

/**
 * An absolute path, or `null` when there is nothing to resolve against.
 *
 * Returning `null` rather than the input is the point: a relative path handed
 * on unresolved is exactly the silent failure this function exists to end.
 */
export function absolutePath(path: string, roots: Roots): string | null {
  const p = path.trim()
  if (!p) return null
  if (p.startsWith('/')) return p
  if (p === '~') return roots.home
  if (p.startsWith('~/')) return join(roots.home, p.slice(2))
  return roots.vault ? join(roots.vault, p) : null
}
