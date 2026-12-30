/**
 * Port layer (ADR-0002).
 *
 * The front end never touches the Tauri APIs directly: it talks to these
 * interfaces. The Tauri adapter is one implementation, the fake adapter
 * another.
 *
 * House rule: no `import` from `@tauri-apps/*` outside `src/adapters/tauri/`.
 */
import type { CodeEditor } from '../domain/external-editor'
import type { SpeakerTurn } from '../features/transcription/domain/diarization'
import type { Entry, Operation } from '../features/journal/domain/journal'
import type { Entity, EntityType } from '../domain/types'

export interface VaultEvent {
  /** Path of the affected entity, relative to the vault root. */
  id: string
  genre: 'maj' | 'suppression'
}

/** Reads and writes the Markdown vault — the single source of truth (ADR-0001). */
export interface VaultPort {
  /** Absolute path of the vault, or `null` when none is open yet. */
  root(): Promise<string | null>
  /**
   * Opens a vault. With no argument, shows a folder picker.
   * Returns the chosen path, or `null` if the user backed out.
   */
  open(path?: string): Promise<string | null>
  /**
   * Lists the raw entries of a folder, one level deep, without opening it as a
   * vault. Used at first run to tell an Obsidian vault from an empty folder.
   */
  inspect(path: string): Promise<string[]>
  /** Every entity in the vault. Files without frontmatter become plain notes. */
  lister(): Promise<Entity[]>
  read(id: string): Promise<Entity | null>
  /** Writes the entity and returns it as re-read, with a fresh timestamp. */
  write(entity: Entity): Promise<Entity>
  remove(id: string): Promise<void>
  /** Writes a binary file (audio recording, attachment) and returns its relative path. */
  ecrireBinaire(path: string, bytes: Uint8Array): Promise<string>
  /**
   * Attachment paths present in the vault, relative to its root.
   *
   * Separate from `lister()`, which returns notes: an attachment is a file,
   * not an entity, and conflating them would put images in the index.
   */
  listerFichiers(): Promise<string[]>
  /**
   * Reads a folder's notes **without adopting it**.
   *
   * The first-run screen shows what is in a vault and asks what to make of it;
   * adopting first would make « choose another vault » a lie, and would have
   * written the `.gitignore` into a folder the user walks away from.
   */
  inspecterNotes(path: string): Promise<{ id: string; content: string }[]>
  lireBinaire(path: string): Promise<Uint8Array>
  /**
   * Reports on-disk changes. Returns the unsubscribe function.
   *
   * Events carry the affected paths: that is what allows reindexing one entry
   * at a time instead of re-reading the whole vault. The adapter filters out
   * its own writes.
   */
  watch(rappel: (events: VaultEvent[]) => void): Promise<() => void>
}

/**
 * Queryable fields. A closed list: since `Criterion` is written by hand in the
 * user's notes, no arbitrary column name may ever reach the SQL (ADR-0006).
 */
export const QUERY_FIELDS = [
  'type',
  'titre',
  'statut',
  'projet',
  'origine',
  'contexte',
  'debut',
  'echeance',
  'date',
  'cree',
  'modifie',
] as const
export type QueryField = (typeof QUERY_FIELDS)[number]

export interface Sort {
  field: QueryField
  sens: 'asc' | 'desc'
}

/**
 * The only way into the data (ADR-0006). Declarative and serialisable: no SQL
 * is ever exposed, neither to query blocks nor to code cells.
 */
/**
 * Fields a criterion can ask to be empty — `sans:` in a block.
 *
 * Two, not every field: these are the ones whose absence is a signal (the
 * catch-all, the scatter) and whose emptiness has one meaning. An empty
 * `statut` is a parse default, not a fact about the note.
 */
export const EMPTY_FIELDS = ['projet', 'echeance'] as const
export type EmptyField = (typeof EMPTY_FIELDS)[number]

export interface Criterion {
  /** Full-text search over title, body and tags. */
  text?: string
  types?: EntityType[]
  project?: string
  /** Contexte de travail. Absent : all contextes. */
  context?: string
  statuts?: string[]
  tags?: string[]
  /**
   * Fields that must be empty, on the kinds of note that carry them: `projet`
   * leaves out people and subjects, which have no subject to lack.
   */
  sans?: EmptyField[]
  /** Inclusive lower bound on a date field. */
  depuis?: { field: QueryField; value: string }
  /** Inclusive upper bound on a date field. */
  jusqu?: { field: QueryField; value: string }
  sort?: Sort[]
  limite?: number
}

export type Aggregate = 'compte' | 'somme' | 'moyenne' | 'min' | 'max'

export interface AggregateCriterion extends Criterion {
  grouperPar: QueryField
  /** Defaults to `compte`. */
  agregat?: Aggregate
  /** The aggregated field. Required for every agregat except `compte`. */
  sur?: QueryField
}

export interface Group {
  /** `null` when the grouping field is empty on that entity. */
  key: string | null
  value: number
}

export interface SearchHit {
  entity: Entity
  /** Relevance score; by convention, higher is better. */
  score: number
  /**
   * Excerpt of the body around the matches, with the matched passages wrapped
   * in the markers defined in `domain/search.ts`.
   */
  extracted?: string
}

/**
 * Rebuildable index (ADR-0001). Holds no critical state: `reconstruire()` must
 * always be able to start again from the vault alone.
 */
export interface IndexPort {
  /**
   * Selects a vault's index. Each vault has its own: mixing their entities
   * would make the indicators wrong with nothing to signal it.
   */
  utiliser(key: string): Promise<void>
  rebuild(entities: Entity[]): Promise<void>
  majEntite(entity: Entity): Promise<void>
  without(id: string): Promise<void>
  /** Recherche plein textOf (FTS5). */
  chercher(criterion: Criterion): Promise<SearchHit[]>
  /** Aggregation, computed in SQL so a custom page never loads the whole vault. */
  agreger(criterion: AggregateCriterion): Promise<Group[]>
  /** Semantic search: embeddings as BLOBs, cosine similarity in TypeScript (ADR-0005). */
  chercherSemantique(vecteur: Float32Array, limite?: number): Promise<SearchHit[]>
  /**
   * The notes closest to `id`, from the vector already stored for it — no
   * call to the embedder, so it can run every time a note opens.
   *
   * `null` when the note has no vector yet: « nothing is close » and « nothing
   * was computed » are two answers, and only the second is fixed by a click.
   */
  proches(id: string, limite?: number): Promise<SearchHit[] | null>
  /** Stores a note's vector. Replaces the previous one. */
  majEmbedding(
    id: string,
    vecteur: Float32Array,
    model: string,
    maj: string,
  ): Promise<void>
  /** What is stored, to decide what has to be recomputed. */
  etatEmbeddings(): Promise<Record<string, { model: string; maj: string }>>
  /** Entities whose body links to `id` through a wikilink. */
  backlinks(id: string): Promise<Entity[]>
}

export interface Device {
  id: string
  name: string
  /** True for a virtual device such as BlackHole, which carries system audio. */
  sonSysteme: boolean
}

export interface CaptureState {
  enCours: boolean
  /** Elapsed time, in seconds. */
  duration: number
  /** Instantaneous level between 0 and 1, for a visual meter. */
  level: number
}

/**
 * Audio capture. Microphone and system audio both go through `getUserMedia`:
 * BlackHole exposes system audio as an ordinary input device (ADR-0005).
 */
export interface AudioPort {
  devices(): Promise<Device[]>
  /** Starts capturing. Several `ids` are mixed — that is how a call is caught whole. */
  start(ids: string[]): Promise<void>
  /** Stops and returns the path of the recording written into the vault. */
  stop(): Promise<string>
  state(): CaptureState
}

export interface Segment {
  start: number
  end: number
  text: string
  /** Only set when diarisation is on. Out of scope for v1 (ADR-0003). */
  locuteur?: string
}

/** whisper.cpp en sidecar (ADR-0005). */
export interface TranscriberPort {
  transcribe(
    cheminAudio: string,
    options?: { spokenLang?: string; progression?: (part: number) => void },
  ): Promise<Segment[]>
}

export interface Extraction {
  resume: string
  actions: { title: string; due?: string; assigneA?: string }[]
  decisions: { title: string; context: string; choice: string; consequences: string }[]
  participants: string[]
}

export type ExtractionEngine = 'ollama' | 'claude'

/**
 * Extracts actions and decisions from a transcript.
 * Two implementations, chosen at runtime (ADR-0004).
 */
export interface ExtractorPort {
  moteursDisponibles(): Promise<ExtractionEngine[]>
  extract(transcription: string, engine: ExtractionEngine): Promise<Extraction>
}

/** Opens a document in its native application. No web equivalent (ADR-0002). */
export interface ShellPort {
  ouvrirChemin(path: string): Promise<void>
  ouvrirUrl(url: string): Promise<void>
  /** Reveals the file in the Finder. */
  reveal(path: string): Promise<void>
  /**
   * Opens a folder in a code editor.
   *
   * The path may start with `~/`: the adapter expands it, since the front end
   * has no idea where the home directory is.
   */
  ouvrirProjet(path: string, editor: CodeEditor): Promise<void>
  /**
   * URL prefix the webview needs to read a file from the vault.
   *
   * An `<img src="images/a.png">` loads nothing inside a Tauri webview: it has
   * to go through the `asset:` protocol. The prefix is resolved once and the
   * interface concatenates — rather than a round trip per image.
   */
  urlCoffre(): Promise<string>
}

export interface QueryOutput {
  stdout: string
  stderr: string
  code: number
  /** Wall-clock run time, in milliseconds. */
  duration: number
}

/** Runs a code cell. Deno as a sidecar, no state kept between cells (ADR-0003). */
export interface RunnerPort {
  /** `permissions` follows Deno's naming: `net`, `read`, `write`. Empty means deny everything. */
  run(
    code: string,
    lang: 'typescript' | 'javascript',
    permissions?: string[],
  ): Promise<QueryOutput>
}

/**
 * Global shortcut that opens the quick-capture window.
 *
 * Goes through a port like everything else: the application may not talk to
 * Tauri directly (ADR-0002), not even for a keyboard shortcut.
 */
export interface CapturePort {
  /** Registers the key combination, replacing any previous one. */
  activate(combinaison: string): Promise<void>
  desactiver(): Promise<void>
}

/**
 * Fetches a calendar published as iCalendar.
 *
 * A port of its own rather than a `fetch` in the interface: the destination is
 * constrained by the Tauri capabilities, and the front end has no business
 * reaching outside the sandbox (ADR-0002).
 */
export interface CalendarPort {
  /** Returns the raw ICS feed. Throws if the host is not allow-listed. */
  recuperer(url: string): Promise<string>
}

/**
 * Speaker diarisation — « qui a dit quoi » (ADR-0003, optional).
 *
 * A separate port from `TranscriberPort` because it is a separate tool with a
 * separate failure mode: the models may be missing while transcription works
 * perfectly. `available()` is what lets the interface offer the feature only
 * when it can actually deliver it.
 */
export interface DiarizerPort {
  /** Whether the binary and both models are present. Never throws. */
  available(): Promise<boolean>
  /** Speaker turns over the whole recording. */
  segmenter(cheminAudio: string): Promise<SpeakerTurn[]>
}

/**
 * Embeddings, for semantic search (ADR-0005).
 *
 * A port of its own rather than a method on the index: the index stores the
 * vectors and compares them, the model produces them, and the two fail in
 * completely different ways — a missing model is not a corrupt index.
 */
export interface EmbedderPort {
  /** Identifier of the model in use. Changing it invalidates every vector. */
  readonly model: string
  /** Whether the model is installed and answering. Never throws. */
  available(): Promise<boolean>
  /** One vector per text, in the same order. Throws if the batch comes back short. */
  plonger(textes: string[]): Promise<Float32Array[]>
}

/**
 * The log of operations that changed the vault.
 *
 * Deliberately separate from `VaultPort`: this file lives in the application's
 * data directory, not in the vault. A record about the notes is not one of the
 * notes, and it has no business being versioned alongside them.
 */
export interface JournalPort {
  /** Appends one entry. Never throws: losing a log line must not lose the operation. */
  consigner(op: Operation): Promise<void>
  /** The whole log, oldest first. */
  readEntries(): Promise<Entry[]>
  /** Opens the log file in the system's file browser. */
  reveal(): Promise<void>
}

export interface Platform {
  vault: VaultPort
  index: IndexPort
  audio: AudioPort
  transcriber: TranscriberPort
  extractor: ExtractorPort
  shell: ShellPort
  runner: RunnerPort
  capture: CapturePort
  calendrier: CalendarPort
  journal: JournalPort
  diarizer: DiarizerPort
  embedder: EmbedderPort
}
