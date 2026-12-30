/**
 * The welcome screen: opening an existing vault, creating an empty one, or one
 * full of invented data to try the application out.
 */
import { ref } from 'vue'
import { demoVault } from '../../domain/demo'
import { DisplayableError } from '../../domain/errors'
import type { Locale } from '../../domain/i18n'
import type { RawNote, Proposal } from '../../domain/import'
import { seedFiles, shapeOf } from '../../domain/onboarding'
import type { Settings } from '../../domain/settings'
import type { Entity } from '../../domain/types'
import type { VaultState } from './vault-state'

export interface OnboardingHost {
  updateSettings: (patch: Partial<Settings>) => void
  /** Records the vault in the settings, points the index at it, and loads it. */
  adoptVault: (path: string) => Promise<void>
  /** The normal write path. */
  write: (entity: Entity) => Promise<void>
  locale: () => Locale
}

export function useOnboarding(s: VaultState, host: OnboardingHost) {
  /** The vault being examined, before anything is written to it. */
  const candidateVault = ref('')
  const candidateNotes = ref<RawNote[]>([])
  const reading = ref(false)
  const encoder = new TextEncoder()

  /**
   * Opens an existing vault — but **reads it before adopting it**.
   *
   * Nothing is written at this point, not even the `.gitignore`: the user is
   * about to be shown what is in there and asked what to make of it, and they
   * can still walk away. Writing first would make « choose another vault » a
   * lie.
   */
  async function openExisting() {
    try {
      const path = await s.platform.value!.vault.open()
      if (!path) return
      candidateVault.value = path
      reading.value = true
      candidateNotes.value = await s.platform.value!.vault.inspecterNotes(path)
    } catch (e) {
      s.report(e)
    } finally {
      reading.value = false
    }
  }

  /** Applies the accepted proposals, then the chosen limits, then opens. */
  async function finishOnboarding(
    propositions: Proposal[],
    projectLimit: number,
    cadenceRevue: number,
  ) {
    try {
      host.updateSettings({ projectLimit, cadenceRevue })
      await host.adoptVault(candidateVault.value)

      for (const p of propositions) {
        const note = s.entities.value.find((e) => e.id === p.id)
        if (!note) continue
        // An imported project starts **paused**: adopting it active would
        // cross the limit in the first second, and the discipline would begin
        // with a refusal.
        const champs =
          p.type === 'projet'
            ? { type: 'projet', status: 'en-pause', milestones: [] }
            : { type: 'reunion', date: note.created, participants: [], projects: [] }
        await host.write({ ...note, ...champs } as Entity)
      }
      candidateVault.value = ''
      candidateNotes.value = []
    } catch (e) {
      s.report(e)
    }
  }

  function cancelOnboarding() {
    candidateVault.value = ''
    candidateNotes.value = []
  }

  /**
   * Creates a vault in the chosen folder.
   *
   * A folder that already holds notes is opened as it stands: seeding over
   * someone's existing notes would be presumptuous, and the templates would
   * collide with theirs.
   */
  async function createVault() {
    try {
      const plat = s.platform.value!
      const path = await plat.vault.open()
      if (!path) return
      const entries = await plat.vault.inspect(path)
      if (shapeOf(entries) === 'empty') {
        for (const f of seedFiles(new Date(), host.locale())) {
          await plat.vault.ecrireBinaire(f.path, encoder.encode(f.content))
        }
      }
      await host.adoptVault(path)
    } catch (e) {
      s.report(e)
    }
  }

  /**
   * Creates a vault full of invented data, for trying the application out.
   *
   * Same guard as `createVault`: an empty folder only. Pouring fake projects
   * over someone's notes is exactly the accident this refusal exists to
   * prevent.
   */
  async function createDemoVault() {
    try {
      const plat = s.platform.value!
      const path = await plat.vault.open()
      if (!path) return
      const entries = await plat.vault.inspect(path)
      if (shapeOf(entries) !== 'empty') {
        s.report(new DisplayableError('error.demoFolderNotEmpty'))
        return
      }
      for (const f of demoVault(new Date(), host.locale())) {
        await plat.vault.ecrireBinaire(f.path, encoder.encode(f.content))
      }
      await host.adoptVault(path)
    } catch (e) {
      s.report(e)
    }
  }

  return {
    candidateVault,
    candidateNotes,
    reading,
    openExisting,
    finishOnboarding,
    cancelOnboarding,
    createVault,
    createDemoVault,
  }
}
