import { convertFileSrc } from '@tauri-apps/api/core'
import { homeDir, join } from '@tauri-apps/api/path'
import { openPath, openUrl, revealItemInDir } from '@tauri-apps/plugin-opener'
import { urlEditeur, type EditeurCode } from '../../domain/editeur-externe'
import type { ShellPort } from '../../ports'

/** Ouverture d'un document dans son application native — sans équivalent web (ADR-0002). */
export class TauriShell implements ShellPort {
  #racine: () => string | null

  constructor(racine: () => string | null) {
    this.#racine = racine
  }

  async urlCoffre() {
    const racine = this.#racine()
    return racine ? convertFileSrc(racine) : ''
  }

  async ouvrirChemin(chemin: string) {
    await openPath(chemin)
  }
  async ouvrirUrl(url: string) {
    await openUrl(url)
  }
  async reveler(chemin: string) {
    await revealItemInDir(chemin)
  }

  async ouvrirProjet(chemin: string, editeur: EditeurCode) {
    const absolu = chemin.startsWith('~/')
      ? await join(await homeDir(), chemin.slice(2))
      : chemin
    const url = urlEditeur(editeur, absolu)
    // Pas de schéma : on laisse le système choisir l'application.
    if (url) await openUrl(url)
    else await openPath(absolu)
  }
}
