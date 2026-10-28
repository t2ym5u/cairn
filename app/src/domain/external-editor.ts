/**
 * Opening a repository in a code editor.
 *
 * We go through the editor's **URL scheme** rather than its command-line
 * binary: `vscode://file/...` works as soon as the application is installed,
 * without depending on `code` being on the PATH or on an extra execution
 * permission.
 */

export const EDITORS = ['vscode', 'cursor', 'systemDark'] as const
export type CodeEditor = (typeof EDITORS)[number]

export const EDITOR_LABEL: Record<CodeEditor, string> = {
  vscode: 'editor.vscode',
  cursor: 'editor.cursor',
  // The stored value stays `systemDark` — a rename accident of the English
  // pass, but it is what sits in people's settings, and data does not get
  // renamed (ADR-0015). The translation key is code, and does.
  systemDark: 'editor.system',
}

/** The editor's URL scheme, or `null` to let the system decide. */
const SCHEMA: Record<CodeEditor, string | null> = {
  vscode: 'vscode',
  cursor: 'cursor',
  systemDark: null,
}

/**
 * Builds the opening URL for an **absolute** path.
 *
 * Returns `null` for the « system » editor, in which case the caller opens the
 * path directly. Each segment is encoded separately: encoding the whole path
 * would escape the separators.
 */
export function editorUrl(editor: CodeEditor, cheminAbsolu: string): string | null {
  const schema = SCHEMA[editor]
  if (!schema) return null
  const segments = cheminAbsolu.split('/').filter(Boolean).map(encodeURIComponent)
  return `${schema}://file/${segments.join('/')}`
}
