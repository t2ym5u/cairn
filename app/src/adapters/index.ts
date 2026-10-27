/**
 * Adapter selection.
 *
 * Outside Tauri — `pnpm dev` in a browser — we fall back to the fake adapter,
 * which allows building the interface without compiling anything.
 */
import type { Platform } from '../ports'

const inTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export async function createPlatform(): Promise<{ platform: Platform; natif: boolean }> {
  if (inTauri()) {
    const { createTauriPlatform } = await import('./tauri')
    return { platform: createTauriPlatform(), natif: true }
  }
  const { createMockPlatform } = await import('./mock')
  return { platform: createMockPlatform(), natif: false }
}
