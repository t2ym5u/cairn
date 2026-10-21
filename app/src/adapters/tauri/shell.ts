import { convertFileSrc } from '@tauri-apps/api/core'
import { homeDir, join } from '@tauri-apps/api/path'
import { openPath, openUrl, revealItemInDir } from '@tauri-apps/plugin-opener'
import { urlEditeur, type EditeurCode } from '../../domain/external-editor'
import type { ShellPort } from '../../ports'

/** Ouverture d'un document dans son application native — sans équivalent web (ADR-0002). */
export class TauriShell implements ShellPort {
  #root: () => string | null

  constructor(root: () => string | null) {
    this.#root = root
  }

  async urlCoffre() {
    const root = this.#root()
    return root ? convertFileSrc(root) : ''
  }

  async ouvrirChemin(path: string) {
    await openPath(path)
  }
  async ouvrirUrl(url: string) {
    await openUrl(url)
  }
  async reveler(path: string) {
    await revealItemInDir(path)
  }

  async ouvrirProjet(path: string, editeur: EditeurCode) {
    const absolu = path.startsWith('~/')
      ? await join(await homeDir(), path.slice(2))
      : path
    const url = urlEditeur(editeur, absolu)
    // Pas de schéma : on laisse le système choisir l'application.
    if (url) await openUrl(url)
    else await openPath(absolu)
  }
}
