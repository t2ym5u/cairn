/**
 * The command palette and the window's own shortcuts.
 */
import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { toEntity } from '../../domain/frontmatter'
import type { Locale } from '../../domain/i18n'
import { missingMethodFiles } from '../../domain/onboarding'
import type { RunnableCommand } from '../../domain/palette'
import type { Settings } from '../../domain/settings'
import type { Entity } from '../../domain/types'
import { MAIN_VIEWS, type MainView } from '../../domain/views'
import { type CommandContext, enabled, FEATURES } from '../../features'
import { windowShortcutApplies } from '../typing'
import type { VaultState } from './vault-state'

/** The verbs the palette and the shortcuts reach for — all of them the host's. */
export interface PaletteHost {
  settings: Ref<Settings>
  updateSettings: (patch: Partial<Settings>) => void
  currentNote: Ref<Entity | undefined>
  navigate: (v: MainView) => void
  save: (entity: Entity) => Promise<void>
  undo: () => Promise<string | null>
  openWhatsNew: () => void
  toggleRightPanel: () => void
  revealCurrent: () => Promise<void>
  goBack: () => void
  goForward: () => void
  locale: () => Locale
}

export function usePalette(s: VaultState, host: PaletteHost) {
  /**
   * « Aller à », or `null` while closed: what the field starts with — empty
   * for the notes, `>` for the commands. ⌘K and ⇧⌘P from anywhere, Escape to
   * leave.
   */
  const paletteOpen = ref<string | null>(null)
  const togglePalette = (start: string) =>
    (paletteOpen.value = paletteOpen.value === null ? start : null)

  /**
   * Brings the method to a vault adopted as it stands: its note and the
   * minutes template, written only where missing. Offered while something is
   * missing, so the command disappears once it has done its job.
   */
  const methodFiles = () =>
    missingMethodFiles(s.entities.value, new Date(), host.locale())
  async function addMethod() {
    const files = methodFiles()
    const stamp = new Date().toISOString()
    for (const f of files) await host.save(toEntity(f.path, f.content, stamp))
    s.message.value = s.t('command.methodAdded', { n: files.length })
  }

  const toggleSidebar = () =>
    host.updateSettings({ sidebarPliee: !host.settings.value.sidebarPliee })

  /** The verbs a feature's command may use — few, and all of them the host's. */
  const commandContext = (): CommandContext => ({
    platform: s.platform.value!,
    settings: host.settings.value,
    note: host.currentNote.value,
    openView: host.navigate,
    updateSettings: host.updateSettings,
    rewrite: (note, content) => host.save({ ...note, content }),
    undo: host.undo,
    notify: (key, params) => (s.message.value = s.t(key, params)),
  })

  /**
   * The palette's commands: the application's own, then each feature's, then
   * a switch per feature that has one — generated from the registry, so a new
   * feature is reachable from the keyboard without this list changing.
   */
  const paletteCommands = computed<RunnableCommand[]>(() => {
    const t = s.t
    const settings = host.settings.value
    const c = commandContext()
    const out: RunnableCommand[] = [
      ...MAIN_VIEWS.map((v) => ({
        id: `goto:${v.key}`,
        text: t('command.goto', { view: t(v.label) }),
        run: () => host.navigate(v.key),
      })),
      {
        id: 'settings',
        text: t('command.settings'),
        run: () => host.navigate('reglages'),
      },
      { id: 'whatsNew', text: t('command.whatsNew'), run: host.openWhatsNew },
      { id: 'sidebar', text: t('command.toggleSidebar'), run: toggleSidebar },
      {
        id: 'rightPanel',
        text: t('command.toggleRightPanel'),
        run: host.toggleRightPanel,
      },
    ]
    if (s.platform.value && methodFiles().length > 0) {
      out.push({
        id: 'addMethod',
        text: t('command.addMethod'),
        run: () => void addMethod().catch(s.report),
      })
    }
    if (host.currentNote.value) {
      out.push({
        id: 'reveal',
        text: t('command.revealNote'),
        run: () => void host.revealCurrent(),
      })
    }
    for (const f of FEATURES) {
      if (!enabled(f, settings)) continue
      for (const k of f.commands ?? []) {
        if (k.when && !k.when(c)) continue
        out.push({
          id: k.id,
          text: t(k.label),
          run: () => void Promise.resolve(k.run(commandContext())).catch(s.report),
        })
      }
    }
    for (const f of FEATURES) {
      if (!f.reglage) continue
      const key = f.reglage
      const on = enabled(f, settings)
      out.push({
        id: `toggle:${f.id}`,
        text: t(on ? 'command.disable' : 'command.enable', { name: t(f.label) }),
        run: () => host.updateSettings({ [key]: !on } as Partial<Settings>),
      })
    }
    return out
  })

  /**
   * The shortcuts that belong to the window rather than to a field.
   *
   * ⌘\\ folds the sidebar, as in most editors. ⌘K and ⌘O both open « Aller à »
   * — the first is where a VS Code hand reaches, the second where an Obsidian
   * one does, and binding both costs nothing.
   *
   * ⌘[ ⌘] ⌘← ⌘→ are **shared** with whoever has the caret, and sharing is what
   * broke them: see `windowShortcutApplies`. Where one is typing, they are the
   * editor's.
   */
  function onShortcut(e: KeyboardEvent) {
    if (!(e.metaKey || e.ctrlKey)) return
    // ⌥⌘B folds the right-hand panel, as in VS Code. Read on the physical key:
    // with ⌥ held, macOS hands `e.key` a symbol (« ∫ »), and that symbol moves
    // with the keyboard layout. No editor claims it, so it applies while
    // typing.
    if (e.altKey && e.code === 'KeyB') {
      e.preventDefault()
      host.toggleRightPanel()
      return
    }
    // ⇧⌘P, the commands — VS Code's. Read on the physical key too: with ⇧
    // held, `e.key` is « P ». No editor claims it.
    if (e.shiftKey && e.code === 'KeyP') {
      e.preventDefault()
      togglePalette('>')
      return
    }
    if (!windowShortcutApplies(e.key, e.target)) return
    if (e.key === '\\') {
      e.preventDefault()
      toggleSidebar()
    } else if (e.key === 'k' || e.key === 'o') {
      e.preventDefault()
      togglePalette('')
    } else if (e.key === '[' || e.key === 'ArrowLeft') {
      // Both pairs: ⌘[ is the editor's, ⌘← the one a Mac hand reaches for.
      e.preventDefault()
      host.goBack()
    } else if (e.key === ']' || e.key === 'ArrowRight') {
      e.preventDefault()
      host.goForward()
    }
  }

  onMounted(() => window.addEventListener('keydown', onShortcut))
  onBeforeUnmount(() => window.removeEventListener('keydown', onShortcut))

  return { paletteOpen, togglePalette, paletteCommands }
}
