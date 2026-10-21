/**
 * Sélection de l'adaptateur.
 *
 * Hors Tauri — `pnpm dev` dans un navigateur — on retombe sur l'adaptateur
 * factice, ce qui permet de développer l'interface sans compiler quoi que ce soit.
 */
import type { Platform } from '../ports'

const dansTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export async function creerPlatform(): Promise<{ platform: Platform; natif: boolean }> {
  if (dansTauri()) {
    const { creerTauriPlatform } = await import('./tauri')
    return { platform: creerTauriPlatform(), natif: true }
  }
  const { creerMockPlatform } = await import('./mock')
  return { platform: creerMockPlatform(), natif: false }
}
