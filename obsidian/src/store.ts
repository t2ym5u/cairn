/**
 * The vault, read and written as Cairn's typed entities.
 *
 * The same `toEntity` / `toFile` as the application: a note written by the
 * plugin is byte-for-byte what Cairn would have written, unknown frontmatter
 * keys included (ADR-0001). Obsidian is the one writer to the disk here, and
 * `vault.process` is its atomic read-modify-write — what the plugin changes in
 * a note is applied to the text as it is *now*, not as it was when read.
 */
import { type App, normalizePath, TFile } from 'obsidian'
import { type Entity, toEntity, toFile } from './core'
import { referencesAsLinks, type Resolved, resolveReferences } from './references'

const day = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

export class EntityStore {
  #app: App

  constructor(app: App) {
    this.#app = app
  }

  /** The entity, with subjects written as links resolved to their path. */
  #resolved(file: TFile, raw: string): Resolved {
    const entity = toEntity(file.path, raw, {
      created: day(file.stat.ctime),
      modified: day(file.stat.mtime),
    })
    return resolveReferences(
      entity,
      raw,
      (target) =>
        this.#app.metadataCache.getFirstLinkpathDest(target, file.path)?.path ?? null,
    )
  }

  entityOf(file: TFile, raw: string): Entity {
    return this.#resolved(file, raw).entity
  }

  async read(file: TFile): Promise<Entity> {
    return this.entityOf(file, await this.#app.vault.cachedRead(file))
  }

  /**
   * Every note of the vault. `cachedRead` keeps it cheap: a few thousand notes
   * read from Obsidian's cache take milliseconds, and the domain functions
   * this feeds (`resume`, `canOpenProject`, `propose`) want the whole picture.
   */
  async all(): Promise<Entity[]> {
    const files = this.#app.vault.getMarkdownFiles()
    return Promise.all(files.map((f) => this.read(f)))
  }

  /**
   * Rewrites one entity, applying `change` to the version currently on disk.
   *
   * A subject the change leaves alone goes back as it was written; one it sets
   * is written as a link, like a subject chosen in TaskNotes. Rewriting the
   * untouched ones would migrate the vault's format behind the user's back.
   */
  async update(file: TFile, change: (e: Entity) => Entity): Promise<void> {
    await this.#app.vault.process(file, (raw) => {
      const { entity, restore } = this.#resolved(file, raw)
      const before = entity as unknown as Record<string, unknown>
      const after = change(entity)
      const changed = (field: string) =>
        JSON.stringify((after as unknown as Record<string, unknown>)[field]) !==
        JSON.stringify(before[field])
      return toFile(restore(referencesAsLinks(after, this.#linkOf(file.path), changed)))
    })
  }

  #linkOf(from: string) {
    return (target: string): string | null => {
      const file = this.fileOf(target)
      return file ? this.#app.metadataCache.fileToLinktext(file, from, true) : null
    }
  }

  /** Writes a new entity, creating its folder when needed. */
  async create(entity: Entity): Promise<TFile> {
    const path = normalizePath(entity.id)
    const folder = path.split('/').slice(0, -1).join('/')
    if (folder && !this.#app.vault.getAbstractFileByPath(folder)) {
      await this.#app.vault.createFolder(folder)
    }
    const linked = referencesAsLinks(entity, this.#linkOf(path))
    return this.#app.vault.create(path, toFile(linked))
  }

  fileOf(id: string): TFile | null {
    const f = this.#app.vault.getAbstractFileByPath(normalizePath(id))
    return f instanceof TFile ? f : null
  }

  /** Every path already taken, for `newEntity` to pick a free one. */
  takenPaths(): string[] {
    return this.#app.vault.getFiles().map((f) => f.path)
  }
}
