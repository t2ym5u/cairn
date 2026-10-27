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
import type { RunnerPort, QueryOutput } from '../../../ports'
import { ErreurAffichable } from '../../../domain/errors'

const SUBFOLDER = 'cellules'
const FILE_NAME = 'cellule.ts'

export class DenoRunner implements RunnerPort {
  /** Since the path is fixed, runs are serialised. */
  #file: Promise<unknown> = Promise.resolve()

  async executer(
    code: string,
    langage: 'typescript' | 'javascript',
    permissions: string[] = [],
  ): Promise<QueryOutput> {
    if (permissions.length) {
      throw new ErreurAffichable('erreur.permissionsNonSupportees', {
        permissions: permissions.join(', '),
      })
    }
    const tache = this.#file.then(() => this.#lancer(code, langage))
    // A failing cell must not block the queue.
    this.#file = tache.catch(() => undefined)
    return tache
  }

  async #lancer(
    code: string,
    langage: 'typescript' | 'javascript',
  ): Promise<QueryOutput> {
    const folder = await join(await appLocalDataDir(), SUBFOLDER)
    await mkdir(folder, { recursive: true })
    const path = await join(folder, FILE_NAME)

    // The file always carries the .ts extension: Deno reads JavaScript as a
    // superset, so there is no need to vary the path.
    void langage
    await writeTextFile(path, code)

    const start = performance.now()
    const commande = Command.create('deno', ['run', '--no-prompt', '--quiet', path])
    let result: Awaited<ReturnType<typeof commande.execute>>
    try {
      result = await commande.execute()
    } catch (e) {
      throw new ErreurAffichable('erreur.denoIntrouvable', {
        detail: e instanceof Error ? e.message : String(e),
      })
    }
    return {
      stdout: result.stdout,
      stderr: result.stderr,
      code: result.code ?? -1,
      duration: Math.round(performance.now() - start),
    }
  }
}
