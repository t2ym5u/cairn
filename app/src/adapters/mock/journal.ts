/** The operation log, in memory: enough to exercise the panel without Tauri. */
import type { Entree, Operation } from '../../domain/journal'
import type { JournalPort } from '../../ports'

export class MockJournal implements JournalPort {
  private readonly entrees: Entree[] = []

  async consigner(op: Operation): Promise<void> {
    this.entrees.push({ at: new Date().toISOString(), op })
  }

  async lire(): Promise<Entree[]> {
    return [...this.entrees]
  }

  async reveler(): Promise<void> {
    // Aucun fichier à révéler hors de Tauri.
  }
}
