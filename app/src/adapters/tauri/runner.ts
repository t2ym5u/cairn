/**
 * Exécution des cellules de code (ADR-0003).
 *
 * Deno est invoqué via `plugin-shell`. Le code est écrit dans un fichier au
 * chemin **fixe** sous le répertoire de données de l'application, ce qui permet
 * de verrouiller les arguments autorisés dans les capacités Tauri : le front ne
 * peut pas faire exécuter autre chose que ce fichier.
 *
 * `--no-prompt` fait échouer toute demande de permission au lieu de la
 * solliciter. Deno refusant tout par défaut, la cellule ne touche ni au réseau
 * ni au disque.
 */
import { appLocalDataDir, join } from '@tauri-apps/api/path'
import { mkdir, writeTextFile } from '@tauri-apps/plugin-fs'
import { Command } from '@tauri-apps/plugin-shell'
import type { RunnerPort, Sortie } from '../../ports'

const SOUS_DOSSIER = 'cellules'
const NOM_FICHIER = 'cellule.ts'

export class DenoRunner implements RunnerPort {
  /** Le chemin étant fixe, les exécutions sont sérialisées. */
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
    // Une cellule en échec ne doit pas bloquer la file.
    this.#file = tache.catch(() => undefined)
    return tache
  }

  async #lancer(code: string, langage: 'typescript' | 'javascript'): Promise<Sortie> {
    const dossier = await join(await appLocalDataDir(), SOUS_DOSSIER)
    await mkdir(dossier, { recursive: true })
    const chemin = await join(dossier, NOM_FICHIER)

    // Le fichier porte toujours l'extension .ts : Deno lit le JavaScript comme
    // un sur-ensemble, inutile de faire varier le chemin.
    void langage
    await writeTextFile(chemin, code)

    const debut = performance.now()
    const commande = Command.create('deno', ['run', '--no-prompt', '--quiet', chemin])
    let resultat
    try {
      resultat = await commande.execute()
    } catch (e) {
      throw new Error(
        `Deno introuvable ou non exécutable. Installer Deno et le rendre accessible ` +
          `dans le PATH. (${e instanceof Error ? e.message : String(e)})`,
      )
    }
    return {
      stdout: resultat.stdout,
      stderr: resultat.stderr,
      code: resultat.code ?? -1,
      duree: Math.round(performance.now() - start),
    }
  }
}
