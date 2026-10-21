/**
 * Raccourci global de capture rapide.
 *
 * Affiche la fenêtre `capture` déclarée dans `tauri.conf.json`. Elle est créée
 * masquée au démarrage : on ne la crée pas à la demande, afin que son
 * apparition soit instantanée.
 */
import { Window } from '@tauri-apps/api/window'
import { register, unregister } from '@tauri-apps/plugin-global-shortcut'
import type { CapturePort } from '../../ports'

export class RaccourciCapture implements CapturePort {
  #actuel?: string

  async activate(combinaison: string) {
    if (this.#actuel === combinaison) return
    await this.desactiver()
    await register(combinaison, async (evenement) => {
      // Sans ce filtre, le rappel se déclenche aussi au relâchement.
      if (evenement.state !== 'Pressed') return
      const fenetre = await Window.getByLabel('capture')
      if (!fenetre) return
      await fenetre.center()
      await fenetre.show()
      await fenetre.setFocus()
    })
    this.#actuel = combinaison
  }

  async desactiver() {
    if (!this.#actuel) return
    try {
      await unregister(this.#actuel)
    } catch {
      // Déjà libéré, ou jamais enregistré : rien à faire.
    }
    this.#actuel = undefined
  }
}
