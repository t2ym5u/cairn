/**
 * The operation log, as a JSONL file in the application's data directory.
 *
 * Append-only, so a crash mid-write costs at most the last line — which
 * `parse` already tolerates. The file is pruned only when it is read, which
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
  parse,
  prune,
  MAX_ENTRIES,
  serialise,
  type Entry,
  type Operation,
} from '../domain/journal'
import type { JournalPort } from '../../../ports'

const FILE = 'journal.jsonl'
const DANS = { baseDir: BaseDirectory.AppData } as const

export class FileJournal implements JournalPort {
  async consigner(op: Operation): Promise<void> {
    try {
      // The directory does not exist before the first write.
      await mkdir('', { ...DANS, recursive: true })
      await writeTextFile(FILE, serialise({ at: new Date().toISOString(), op }), {
        ...DANS,
        append: true,
      })
    } catch {
      // Losing a log line must never cost the operation it describes.
    }
  }

  async readEntries(): Promise<Entry[]> {
    try {
      if (!(await exists(FILE, DANS))) return []
      const entryList = parse(await readTextFile(FILE, DANS))
      const kept = prune(entryList)
      // Rewriting only once the cap is exceeded keeps reads cheap.
      if (kept.length < entryList.length) {
        await writeTextFile(FILE, kept.map(serialise).join(''), DANS)
      }
      return kept
    } catch {
      return []
    }
  }

  async reveal(): Promise<void> {
    await revealItemInDir(`${await appDataDir()}/${FILE}`)
  }

  /** Exposed for the settings panel, which says how much the log may hold. */
  readonly max = MAX_ENTRIES
}
