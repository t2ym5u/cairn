/**
 * Adaptateur Tauri. **Seul répertoire autorisé à importer `@tauri-apps/*`**
 * (ADR-0002).
 *
 * Aucun Rust applicatif ici non plus : tout passe par les plugins officiels
 * et des sidecars (ADR-0005).
 */
import type { Platform } from '../../ports'
import { CaptureAudio } from '../web/audio'
import { CalendrierIcs } from './calendar'
import { RaccourciCapture } from './capture'
import { Extracteur } from './extractor'
import { SqliteIndex } from './index-sqlite'
import { DenoRunner } from './runner'
import { WhisperTranscriber } from './transcriber'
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
  }
}
