/**
 * Adapter selection.
 *
 * Outside Tauri — `pnpm dev` in a browser — we fall back to the fake adapter,
 * which allows building the interface without compiling anything.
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
