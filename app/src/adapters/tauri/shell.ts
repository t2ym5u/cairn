import { convertFileSrc } from '@tauri-apps/api/core'
import { homeDir } from '@tauri-apps/api/path'
import { openPath, openUrl, revealItemInDir } from '@tauri-apps/plugin-opener'
import { editorUrl, type CodeEditor } from '../../domain/external-editor'
import { absolutePath } from '../../domain/paths'
import { DisplayableError } from '../../domain/errors'
import type { ShellPort } from '../../ports'

/** Opens a document in its native application — no web equivalent (ADR-0002). */
export class TauriShell implements ShellPort {
  #root: () => string | null

  constructor(root: () => string | null) {
    this.#root = root
  }

  /** Every path goes through here: the opener resolves nothing on its own. */
  async #absolute(path: string): Promise<string> {
    const resolved = absolutePath(path, { home: await homeDir(), vault: this.#root() })
    if (!resolved) throw new DisplayableError('error.unresolvedPath', { path })
    return resolved
  }

  async urlCoffre() {
    const root = this.#root()
    return root ? convertFileSrc(root) : ''
  }

  async ouvrirChemin(path: string) {
    await openPath(await this.#absolute(path))
  }
  async ouvrirUrl(url: string) {
    await openUrl(url)
  }
  async reveal(path: string) {
    await revealItemInDir(await this.#absolute(path))
  }

  async ouvrirProjet(path: string, editor: CodeEditor) {
    const absolu = await this.#absolute(path)
    const url = editorUrl(editor, absolu)
    // No scheme: let the system pick the application.
    if (url) await openUrl(url)
    else await openPath(absolu)
  }
}
