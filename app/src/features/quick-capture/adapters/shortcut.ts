/**
 * Global quick-capture shortcut.
 *
 * Shows the `capture` window declared in `tauri.conf.json`. It is created
 * hidden at startup rather than on demand, so that it appears instantly.
 */
import { Window } from '@tauri-apps/api/window'
import { register, unregister } from '@tauri-apps/plugin-global-shortcut'
import type { CapturePort } from '../../../ports'

export class RaccourciCapture implements CapturePort {
  #actuel?: string

  async activate(combinaison: string) {
    if (this.#actuel === combinaison) return
    await this.desactiver()
    await register(combinaison, async (evenement) => {
      // Without this guard the callback also fires on key release.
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
      // Already released, or never registered: nothing to do.
    }
    this.#actuel = undefined
  }
}
