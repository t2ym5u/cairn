/**
 * Running code cells (ADR-0003).
 *
 * Deno is invoked through `plugin-shell`. The code is written to a file at a
 * **fixed** path under the application data directory, which is what allows
 * locking down the permitted arguments in the Tauri capabilities: the front end
 * cannot have anything but that file executed.
 *
 * `--no-prompt` makes any permission request fail rather than prompt. Since
 * Deno denies everything by default, the cell touches neither network nor disk.
 */
import { appLocalDataDir, join } from '@tauri-apps/api/path'
import { mkdir, writeTextFile } from '@tauri-apps/plugin-fs'
import { Command } from '@tauri-apps/plugin-shell'
import type { RunnerPort, Sortie } from '../../../ports'

const SOUS_DOSSIER = 'cellules'
const NOM_FICHIER = 'cellule.ts'

export class DenoRunner implements RunnerPort {
  /** Since the path is fixed, runs are serialised. */
  #file: Promise<unknown> = Promise.resolve()

  async executer(
    code: string,
    langage: 'typescript' | 'javascript',
    permissions: string[] = [],
  ): Promise<Sortie> {
    if (permissions.length) {
      throw new Error(
        `Permissions non supportées en v1 : ${permissions.join(', ')}. ` +
          'Les cellules s\'exécutent sans accès au réseau ni au disque.',
      )
    }
    const tache = this.#file.then(() => this.#lancer(code, langage))
    // A failing cell must not block the queue.
    this.#file = tache.catch(() => undefined)
    return tache
  }

  async #lancer(code: string, langage: 'typescript' | 'javascript'): Promise<Sortie> {
    const folder = await join(await appLocalDataDir(), SOUS_DOSSIER)
    await mkdir(folder, { recursive: true })
    const path = await join(folder, NOM_FICHIER)

    // The file always carries the .ts extension: Deno reads JavaScript as a
    // superset, so there is no need to vary the path.
    void langage
    await writeTextFile(path, code)

    const start = performance.now()
    const commande = Command.create('deno', ['run', '--no-prompt', '--quiet', path])
    let result
    try {
      result = await commande.execute()
    } catch (e) {
      throw new Error(
        `Deno introuvable ou non exécutable. Installer Deno et le rendre accessible ` +
          `dans le PATH. (${e instanceof Error ? e.message : String(e)})`,
      )
    }
    return {
      stdout: result.stdout,
      stderr: result.stderr,
      code: result.code ?? -1,
      duree: Math.round(performance.now() - start),
    }
  }
}
