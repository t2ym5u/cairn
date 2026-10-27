/**
 * The operation log, as a JSONL file in the application's data directory.
 *
 * Append-only, so a crash mid-write costs at most the last line — which
 * `analyser` already tolerates. The file is pruned only when it is read, which
 * keeps the write path a single `append` with nothing to coordinate.
 */
import { revealItemInDir } from '@tauri-apps/plugin-opener'
import { appDataDir } from '@tauri-apps/api/path'
import {
  BaseDirectory,
  exists,
  mkdir,
  readTextFile,
  writeTextFile,
} from '@tauri-apps/plugin-fs'
import {
  analyser,
  elaguer,
  MAX_ENTREES,
  serialiser,
  type Entree,
  type Operation,
} from '../domain/journal'
import type { JournalPort } from '../../../ports'

const FICHIER = 'journal.jsonl'
const DANS = { baseDir: BaseDirectory.AppData } as const

export class JournalFichier implements JournalPort {
  async consigner(op: Operation): Promise<void> {
    try {
      // The directory does not exist before the first write.
      await mkdir('', { ...DANS, recursive: true })
      await writeTextFile(FICHIER, serialiser({ at: new Date().toISOString(), op }), {
        ...DANS,
        append: true,
      })
    } catch {
      // Losing a log line must never cost the operation it describes.
    }
  }

  async lire(): Promise<Entree[]> {
    try {
      if (!(await exists(FICHIER, DANS))) return []
      const entrees = analyser(await readTextFile(FICHIER, DANS))
      const gardees = elaguer(entrees)
      // Rewriting only once the cap is exceeded keeps reads cheap.
      if (gardees.length < entrees.length) {
        await writeTextFile(FICHIER, gardees.map(serialiser).join(''), DANS)
      }
      return gardees
    } catch {
      return []
    }
  }

  async reveler(): Promise<void> {
    await revealItemInDir(`${await appDataDir()}/${FICHIER}`)
  }

  /** Exposed for the settings panel, which says how much the log may hold. */
  readonly max = MAX_ENTREES
}
