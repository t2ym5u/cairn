/**
 * Adaptateur Tauri. **Seul répertoire autorisé à importer `@tauri-apps/*`**
 * (ADR-0002).
 *
 * Aucun Rust applicatif ici non plus : tout passe par les plugins officiels
 * et des sidecars (ADR-0005).
 */
import type { Platform } from '../../ports'
import { CaptureAudio } from '../web/audio'
import { CalendrierIcs } from './calendrier'
import { RaccourciCapture } from './capture'
import { Extracteur } from './extracteur'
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
    audio: new CaptureAudio((chemin, octets) => vault.ecrireBinaire(chemin, octets)),
    runner: new DenoRunner(),
    transcriber: new WhisperTranscriber((chemin) => vault.lireBinaire(chemin)),
    extractor: new Extracteur(),
    capture: new RaccourciCapture(),
    calendrier: new CalendrierIcs(),
  }
}
