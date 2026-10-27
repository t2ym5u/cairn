/** The operation log, in memory: enough to exercise the panel without Tauri. */
import type { Entry, Operation } from '../domain/journal'
import type { JournalPort } from '../../../ports'

export class MockJournal implements JournalPort {
  private readonly entryList: Entry[] = []

  async consigner(op: Operation): Promise<void> {
    this.entryList.push({ at: new Date().toISOString(), op })
  }

  async readEntries(): Promise<Entry[]> {
    return [...this.entryList]
  }

  async reveal(): Promise<void> {
    // Nothing to reveal outside Tauri.
  }
}
