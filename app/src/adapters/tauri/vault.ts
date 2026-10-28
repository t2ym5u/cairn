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
  stat,
} from '@tauri-apps/plugin-fs'
import { carriesDates, toEntity, toFile } from '../../domain/frontmatter'
import { complete } from '../../domain/gitignore'
import type { Entity } from '../../domain/types'
import type { VaultEvent, VaultPort } from '../../ports'
import { DisplayableError } from '../../domain/errors'

const ROOT_KEY = 'personal-hub.racine'
const IGNORED = new Set(['.git', '.obsidian', '.trash', 'node_modules'])

/**
 * Window during which a file we just wrote is ignored by the watcher. Without
 * it, every save would trigger a reload of what we have only just written.
 */
const WRITE_WINDOW = 2_000

/** The real vault on disk. Entity paths are relative to its root. */
export class TauriVault implements VaultPort {
  #root: string | null = localStorage.getItem(ROOT_KEY)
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
      throw new DisplayableError('error.vaultNotFound', { path: chosen })
    this.#root = chosen
    localStorage.setItem(ROOT_KEY, chosen)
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
      const completed = complete(actuel)
      if (completed !== null) await writeTextFile(path, completed)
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

  async inspecterNotes(path: string): Promise<{ id: string; content: string }[]> {
    try {
      const paths = await this.#walk(path, '')
      return await Promise.all(
        paths.map(async (id) => ({
          id,
          content: await readTextFile(`${path}/${id}`),
        })),
      )
    } catch {
      // An unreadable folder is reported empty: onboarding must stay usable.
      return []
    }
  }

  async lister(): Promise<Entity[]> {
    const root = this.#requireRoot()
    const paths = await this.#walk(root, '')
    const entities = await Promise.all(paths.map((id) => this.read(id)))
    return entities.filter((e): e is Entity => e !== null)
  }

  async read(id: string) {
    const root = this.#requireRoot()
    const absolu = `${root}/${id}`
    if (!(await exists(absolu))) return null
    const raw = await readTextFile(absolu)
    return toEntity(id, raw, await this.#dates(absolu, raw))
  }

  /**
   * Dates for a note whose frontmatter states none.
   *
   * `new Date()` used to answer that, and on a vault converted from Obsidian
   * it is wrong in the worst way: most notes carry no `cree:`, so every one
   * of them read as written **today** — the sidebar's sort by date meant
   * nothing, and the first save froze that lie into the file, since `toFile`
   * writes the dates it was given.
   *
   * The file system knows, so we ask it — but only for the notes that need
   * it. A vault of several thousand notes would otherwise pay a `stat` per
   * file on every rebuild for an answer already written in the frontmatter.
   */
  async #dates(absolu: string, raw: string) {
    const now = new Date().toISOString()
    if (carriesDates(raw)) return { created: now, modified: now }
    try {
      const info = await stat(absolu)
      // `birthtime` is not carried by every file system; `mtime` is the
      // honest second best — a note never changed before it existed.
      const modified = info.mtime?.toISOString() ?? now
      return { created: info.birthtime?.toISOString() ?? modified, modified }
    } catch {
      // A vault on a volume that refuses `stat` must still open.
      return { created: now, modified: now }
    }
  }

  async write(entity: Entity) {
    const root = this.#requireRoot()
    const update = { ...entity, modified: new Date().toISOString() }
    // The folder may not exist: creating a note inside one is precisely how
    // a folder gets created.
    const folder = update.id.split('/').slice(0, -1).join('/')
    if (folder) await mkdir(`${root}/${folder}`, { recursive: true })
    this.#ourWrites.set(update.id, Date.now())
    await writeTextFile(`${root}/${update.id}`, toFile(update))
    return update
  }

  async remove(id: string) {
    this.#ourWrites.set(id, Date.now())
    await remove(`${this.#requireRoot()}/${id}`)
  }

  async ecrireBinaire(path: string, bytes: Uint8Array) {
    const root = this.#requireRoot()
    const folder = path.split('/').slice(0, -1).join('/')
    if (folder) await mkdir(`${root}/${folder}`, { recursive: true })
    await writeFile(`${root}/${path}`, bytes)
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
    const entryList = await readDir(absolu)
    const outputs: string[] = []
    for (const e of entryList) {
      if (e.name.startsWith('.') || IGNORED.has(e.name)) continue
      const relative = prefixe ? `${prefixe}/${e.name}` : e.name
      if (e.isDirectory) {
        outputs.push(...(await this.#walkFichiers(`${absolu}/${e.name}`, relative)))
      } else if (!e.name.toLowerCase().endsWith('.md')) {
        outputs.push(relative)
      }
    }
    return outputs
  }

  async lireBinaire(path: string) {
    return readFile(`${this.#requireRoot()}/${path}`)
  }

  async watch(rappel: (events: VaultEvent[]) => void) {
    const root = this.#requireRoot()
    return watch(
      root,
      (event) => {
        const removal = typeof event.type === 'object' && 'remove' in event.type
        const events = event.paths
          .map((absolu) => this.#relative(root, absolu))
          .filter((id): id is string => id !== null)
          .filter((id) => !this.#isOurOwn(id))
          .map((id) => ({ id, genre: removal ? 'suppression' : 'maj' }) as const)
        if (events.length) rappel(events)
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
    if (segments.some((s) => s.startsWith('.') || IGNORED.has(s))) return null
    return id
  }

  /** True when we have just written this file ourselves. */
  #isOurOwn(id: string): boolean {
    const when = this.#ourWrites.get(id)
    if (when === undefined) return false
    if (Date.now() - when > WRITE_WINDOW) {
      this.#ourWrites.delete(id)
      return false
    }
    return true
  }

  /** Recursive walk, returning `.md` paths relative to the root. */
  async #walk(absolu: string, prefixe: string): Promise<string[]> {
    const entryList = await readDir(absolu)
    const outputs: string[] = []
    for (const e of entryList) {
      if (e.name.startsWith('.') || IGNORED.has(e.name)) continue
      const relative = prefixe ? `${prefixe}/${e.name}` : e.name
      if (e.isDirectory)
        outputs.push(...(await this.#walk(`${absolu}/${e.name}`, relative)))
      else if (e.name.toLowerCase().endsWith('.md')) outputs.push(relative)
    }
    return outputs
  }

  #requireRoot(): string {
    if (!this.#root) throw new DisplayableError('error.noVaultOpen')
    return this.#root
  }
}
