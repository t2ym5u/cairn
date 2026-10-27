/**
 * The Tauri adapter. **The only directory allowed to import `@tauri-apps/*`**
 * (ADR-0002).
 *
 * No application Rust here either: everything goes through the official plugins
 * and external binaries (ADR-0005).
 */
import type { Platform } from '../../ports'
import { CaptureAudio } from '../../features/audio/adapters/capture'
import { CalendrierIcs } from '../../features/calendar/adapters/calendar'
import { RaccourciCapture } from '../../features/quick-capture/adapters/shortcut'
import { SherpaDiarizer } from '../../features/transcription/adapters/diarizer'
import { Extracteur } from '../../features/extraction/adapters/extractor'
import { SqliteIndex } from './index-sqlite'
import { JournalFichier } from '../../features/journal/adapters/journal'
import { OllamaEmbedder } from '../../features/semantic/adapters/embedder'
import { DenoRunner } from '../../features/cells/adapters/runner'
import { WhisperTranscriber } from '../../features/transcription/adapters/transcriber'
import { TauriShell } from './shell'
import { TauriVault } from './vault'

export function creerTauriPlatform(): Platform {
  const vault = new TauriVault()
  return {
    vault,
    shell: new TauriShell(() => vault.racineSync()),
    index: new SqliteIndex(),
    audio: new CaptureAudio((path, octets) => vault.ecrireBinaire(path, octets)),
    runner: new DenoRunner(),
    transcriber: new WhisperTranscriber((path) => vault.lireBinaire(path)),
    extractor: new Extracteur(),
    capture: new RaccourciCapture(),
    calendrier: new CalendrierIcs(),
    journal: new JournalFichier(),
    embedder: new OllamaEmbedder(),
    diarizer: new SherpaDiarizer((path) => vault.lireBinaire(path)),
  }
}
