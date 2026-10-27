import { open } from '@tauri-apps/plugin-dialog'
import {
  exists,
  mkdir,
  readDir,
  readFile,
  readTextFile,
  remove,
  watch,
  writeFile,
  writeTextFile,
} from '@tauri-apps/plugin-fs'
import { versEntite, versFichier } from '../../domain/frontmatter'
import { completer } from '../../domain/gitignore'
import type { Entity } from '../../domain/types'
import type { EvenementCoffre, VaultPort } from '../../ports'
import { ErreurAffichable } from '../../domain/errors'

const CLE_RACINE = 'personal-hub.racine'
const IGNORES = new Set(['.git', '.obsidian', '.trash', 'node_modules'])

/**
 * Window during which a file we just wrote is ignored by the watcher. Without
 * it, every save would trigger a reload of what we have only just written.
 */
const FENETRE_ECRITURE = 2_000

/** The real vault on disk. Entity paths are relative to its root. */
export class TauriVault implements VaultPort {
  #root: string | null = localStorage.getItem(CLE_RACINE)
  /** Recent writes, keyed by relative path, so we do not listen to ourselves. */
  #ourWrites = new Map<string, number>()

  async root() {
    return this.#root
  }

  /** Synchronous access, for callers that cannot await. */
  racineSync(): string | null {
    return this.#root
  }

  /** With no argument, opens the native folder picker. */
  async open(path?: string): Promise<string | null> {
    const chosen =
      path ??
      (await open({ directory: true, multiple: false, title: 'Choisir le coffre' }))
    if (typeof chosen !== 'string') return null
    if (!(await exists(chosen)))
      throw new ErreurAffichable('erreur.coffreIntrouvable', { chemin: chosen })
    this.#root = chosen
    localStorage.setItem(CLE_RACINE, chosen)
    await this.#ensureGitignore()
    return chosen
  }

  /**
   * Tops up the vault's `.gitignore`. Audio recordings have no business in Git
   * history, and that is irreversible once committed.
   */
  async #ensureGitignore() {
    const path = `${this.#requireRoot()}/.gitignore`
    try {
      const actuel = (await exists(path)) ? await readTextFile(path) : ''
      const complete = completer(actuel)
      if (complete !== null) await writeTextFile(path, complete)
    } catch {
      // A read-only vault must not stop us from opening it.
    }
  }

  async inspect(path: string): Promise<string[]> {
    try {
      return (await readDir(path)).map((e) => (e.isDirectory ? `${e.name}/` : e.name))
    } catch {
      // An unreadable folder is reported as empty rather than throwing: the
      // welcome screen must stay usable.
      return []
    }
  }

  async inspecterNotes(path: string): Promise<{ id: string; contenu: string }[]> {
    try {
      const chemins = await this.#walk(path, '')
      return await Promise.all(
        chemins.map(async (id) => ({
          id,
          contenu: await readTextFile(`${path}/${id}`),
        })),
      )
    } catch {
      // Un dossier illisible est rapporté vide : l'accueil doit rester utilisable.
      return []
    }
  }

  async lister(): Promise<Entity[]> {
    const root = this.#requireRoot()
    const chemins = await this.#walk(root, '')
    const entities = await Promise.all(chemins.map((id) => this.read(id)))
    return entities.filter((e): e is Entity => e !== null)
  }

  async read(id: string) {
    const root = this.#requireRoot()
    const absolu = `${root}/${id}`
    if (!(await exists(absolu))) return null
    const raw = await readTextFile(absolu)
    // Fallback timestamp: the real dates live in the frontmatter.
    return versEntite(id, raw, new Date().toISOString())
  }

  async write(entity: Entity) {
    const root = this.#requireRoot()
    const update = { ...entity, modified: new Date().toISOString() }
    // The folder may not exist: creating a note inside one is precisely how
    // a folder gets created.
    const folder = update.id.split('/').slice(0, -1).join('/')
    if (folder) await mkdir(`${root}/${folder}`, { recursive: true })
    this.#ourWrites.set(update.id, Date.now())
    await writeTextFile(`${root}/${update.id}`, versFichier(update))
    return update
  }

  async remove(id: string) {
    this.#ourWrites.set(id, Date.now())
    await remove(`${this.#requireRoot()}/${id}`)
  }

  async ecrireBinaire(path: string, octets: Uint8Array) {
    const root = this.#requireRoot()
    const folder = path.split('/').slice(0, -1).join('/')
    if (folder) await mkdir(`${root}/${folder}`, { recursive: true })
    await writeFile(`${root}/${path}`, octets)
    return path
  }

  /**
   * Attachment paths, relative to the root.
   *
   * Walks the whole vault rather than only `_fichiers/`: an attachment added
   * from Obsidian may sit anywhere, and a report that missed those would be
   * worse than none.
   */
  async listerFichiers(): Promise<string[]> {
    return this.#walkFichiers(this.#requireRoot(), '')
  }

  async #walkFichiers(absolu: string, prefixe: string): Promise<string[]> {
    const entrees = await readDir(absolu)
    const sorties: string[] = []
    for (const e of entrees) {
      if (e.name.startsWith('.') || IGNORES.has(e.name)) continue
      const relative = prefixe ? `${prefixe}/${e.name}` : e.name
      if (e.isDirectory) {
        sorties.push(...(await this.#walkFichiers(`${absolu}/${e.name}`, relative)))
      } else if (!e.name.toLowerCase().endsWith('.md')) {
        sorties.push(relative)
      }
    }
    return sorties
  }

  async lireBinaire(path: string) {
    return readFile(`${this.#requireRoot()}/${path}`)
  }

  async watch(rappel: (evenements: EvenementCoffre[]) => void) {
    const root = this.#requireRoot()
    return watch(
      root,
      (evenement) => {
        const suppression =
          typeof evenement.type === 'object' && 'remove' in evenement.type
        const evenements = evenement.paths
          .map((absolu) => this.#relative(root, absolu))
          .filter((id): id is string => id !== null)
          .filter((id) => !this.#isOurOwn(id))
          .map((id) => ({ id, genre: suppression ? 'suppression' : 'maj' }) as const)
        if (evenements.length) rappel(evenements)
      },
      { recursive: true, delayMs: 300 },
    )
  }

  /** Relative path of a vault `.md`, or `null` when the file is none of our business. */
  #relative(root: string, absolu: string): string | null {
    if (!absolu.startsWith(`${root}/`)) return null
    const id = absolu.slice(root.length + 1)
    if (!id.toLowerCase().endsWith('.md')) return null
    const segments = id.split('/')
    if (segments.some((s) => s.startsWith('.') || IGNORES.has(s))) return null
    return id
  }

  /** True when we have just written this file ourselves. */
  #isOurOwn(id: string): boolean {
    const quand = this.#ourWrites.get(id)
    if (quand === undefined) return false
    if (Date.now() - quand > FENETRE_ECRITURE) {
      this.#ourWrites.delete(id)
      return false
    }
    return true
  }

  /** Recursive walk, returning `.md` paths relative to the root. */
  async #walk(absolu: string, prefixe: string): Promise<string[]> {
    const entrees = await readDir(absolu)
    const sorties: string[] = []
    for (const e of entrees) {
      if (e.name.startsWith('.') || IGNORES.has(e.name)) continue
      const relative = prefixe ? `${prefixe}/${e.name}` : e.name
      if (e.isDirectory)
        sorties.push(...(await this.#walk(`${absolu}/${e.name}`, relative)))
      else if (e.name.toLowerCase().endsWith('.md')) sorties.push(relative)
    }
    return sorties
  }

  #requireRoot(): string {
    if (!this.#root) throw new ErreurAffichable('erreur.aucunCoffreOuvert')
    return this.#root
  }
}
