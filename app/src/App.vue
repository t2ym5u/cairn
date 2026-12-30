<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onErrorCaptured,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { createPlatform } from './adapters'
import { tagInventory, renameTag } from './domain/fields'
import { merge, reconcileTabs, without } from './domain/vault'
import {
  parseIcs,
  needsRefresh,
  type CalendarEvent,
} from './features/calendar/domain/calendar'
import { type Draft, fromDrafts } from './features/extraction/domain/entities'
import { attachmentPath, attachmentMarkdown } from './domain/attachments'
import { applyTemplate, templates as survey, blockTemplates } from './domain/templates'
import { demoVault } from './domain/demo'
import { DisplayableError } from './domain/errors'
import { seedFiles, shapeOf } from './domain/onboarding'
import { actionFromNote, existingFolders, freeId, newEntity } from './domain/creation'
import { replaceLinks, retarget } from './domain/rename'
import type { Entity, Meeting, EntityType } from './domain/types'
import { describeOperation, folderOf } from './features/journal/domain/journal'
import {
  apply,
  load,
  DEFAULTS,
  save as enregistrerReglages,
  type Settings,
} from './domain/settings'
import type { VaultEvent, Platform } from './ports'
import { provideI18n } from './ui/i18n-context'
import { windowShortcutApplies } from './ui/typing'
import { provideSettings } from './ui/settings-context'
import { provideToday } from './ui/today-context'
import { isoDay } from './domain/agenda'
import Enregistreur from './features/audio/ui/Recorder.vue'
import GestionTags from './ui/TagManager.vue'
import Domaines from './ui/Areas.vue'
import ReglagesPanneau from './ui/Settings.vue'
import NoteVue from './ui/NoteView.vue'
import NotePanel from './ui/NotePanel.vue'
import logo from './assets/cairn.svg?raw'
import Agenda from './ui/Agenda.vue'
import Coffres from './ui/Vaults.vue'
import Contexte from './ui/AreaFilter.vue'
import Decisions from './ui/Decisions.vue'
import Gantt from './ui/Gantt.vue'
import NouvelleNote from './ui/NewNote.vue'
import Resume from './ui/Digest.vue'
import Recherche from './ui/Search.vue'
import Onglets from './ui/Tabs.vue'
import Sidebar from './ui/Sidebar.vue'
import Palette from './ui/Palette.vue'
import WhatsNew from './ui/WhatsNew.vue'
import { type CommandContext, enabled, FEATURES, paperFences } from './features'
import type { RunnableCommand } from './domain/palette'
import { RELEASES, VERSION } from './ui/releases'
import { shouldAnnounce } from './domain/changelog'
import { MAIN_VIEWS, type MainView } from './domain/views'
import {
  at,
  back,
  canGoBack,
  canGoForward,
  forget,
  forward,
  go,
  renameIn,
  start,
  type Place,
  type Trail,
} from './domain/history'
import TableauDeBord from './ui/Dashboard.vue'
import { useT } from './ui/i18n-context'
import { bcp47Tag, resolveLocale, translator } from './domain/i18n'
import { catalogue } from './i18n'
import { toEntity, toFile } from './domain/frontmatter'
import { plan, revert, type BulkField } from './domain/bulk'
import { formatMarkdown } from './features/formatting/domain/format'
import fr from './i18n/fr'
import { messageOf } from './domain/errors'
import { isRefusal, repair } from './features/journal/domain/undo'
import { respawn, type Recurring } from './features/recurrence/domain/recurrence'
import { archivePath, isArchived } from './features/housekeeping/domain/archive'
import { orphans as chercherOrphelins } from './features/housekeeping/domain/orphans'
import Entretien from './features/housekeeping/ui/Housekeeping.vue'
import Revue from './features/review/ui/Review.vue'
import { canOpenProject, type Refusal } from './domain/creation'
import LimiteProjets from './features/review/ui/LimiteProjets.vue'
import ExportPanneau from './features/export/ui/Export.vue'
import type { RawNote, Proposal } from './domain/import'
import Accueil from './ui/Onboarding.vue'

const t = useT()

const settings = ref<Settings>(load())
provideSettings(settings)

/**
 * The interface's language.
 *
 * `system` follows the operating system through the webview. The vault's own
 * vocabulary — frontmatter keys, field values, the `hub` grammar — never
 * follows it: it is the file format (ADR-0012).
 */
const i18n = computed(() => {
  const locale = resolveLocale(settings.value.langueUI, navigator.language)
  return { locale, t: translator(catalogue(locale), fr, locale) }
})
provideI18n(i18n)

// The document language, so the webview hyphenates and spell-checks correctly.
watch(i18n, ({ locale }) => document.documentElement.setAttribute('lang', locale), {
  immediate: true,
})

// Applied at once and on every change: the theme must never wait for a
// reload.
watch(
  settings,
  (r) => {
    apply(r, document.documentElement)
    enregistrerReglages(r)
  },
  { immediate: true, deep: true },
)

const updateSettings = (patch: Partial<Settings>) => {
  settings.value = { ...settings.value, ...patch }
}

const platform = shallowRef<Platform>()
const natif = ref(false)
const root = ref<string | null>(null)
const entities = ref<Entity[]>([])
const error = ref<string>()
/** A one-off confirmation — an export written, say. Cleared on the next action. */
const message = ref<string>()

/** Identifiers of the open notes, in tab order. */
const openIds = ref<string[]>([])
const active = ref<string>()
/** The note written a moment ago, which opens where one can type. */
const justCreated = ref<string>()
/**
 * Area of work filtering the views. `''` means all, `__sans` means unassigned.
 *
 * `entityList` stays **complete**: wikilink resolution and the index must see the
 * whole vault, otherwise a link to a note in another area would break.
 */
const activeArea = ref('')

const visibleEntities = computed(() => {
  if (!activeArea.value) return entities.value
  if (activeArea.value === '__sans') return entities.value.filter((e) => !e.area)
  return entities.value.filter((e) => e.area === activeArea.value)
})

const mainView = ref<MainView>('tableau')

/**
 * Where one has been — one trail for the window, views and notes together.
 *
 * Deliberately **not** one trail per tab, as a browser would. Here a tab
 * holds a note and nothing else, while « Tableau de bord → une action →
 * Revue » is one continuous movement; splitting it would leave the views,
 * which are half the journey, with no history at all.
 */
const trail = ref<Trail>(start({ kind: 'view', view: 'tableau' }))

const atStart = computed(() => !canGoBack(trail.value))
const atEnd = computed(() => !canGoForward(trail.value))

/** Applies a place **without** recording it — which is all back and forward do. */
function land(p: Place) {
  if (p.kind === 'view') showView(p.view)
  else openNote(p.id)
}

function goBack() {
  if (atStart.value) return
  trail.value = back(trail.value)
  land(at(trail.value))
}

function goForward() {
  if (atEnd.value) return
  trail.value = forward(trail.value)
  land(at(trail.value))
}

/** Records a place one has arrived at by any other means than the two buttons. */
function record(p: Place) {
  trail.value = go(trail.value, p)
}

function showView(v: MainView) {
  mainView.value = v
  active.value = undefined
  // Surveying the orphans walks the whole vault: we only do it on arriving
  // at the view that shows them.
  if (v === 'entretien') void surveyOrphans()
}

function navigate(v: MainView) {
  showView(v)
  record({ kind: 'view', view: v })
}
const sidebar = ref<InstanceType<typeof Sidebar>>()
const noteView = ref<InstanceType<typeof NoteVue>>()

const toggleRightPanel = () =>
  updateSettings({ panneauDroitPlie: !settings.value.panneauDroitPlie })

/**
 * Reveals the current note in the tree. Unfolds the sidebar when needed —
 * otherwise the button would do nothing visible.
 */
async function revealCurrent() {
  if (!active.value) return
  if (settings.value.sidebarPliee) {
    updateSettings({ sidebarPliee: false })
    await nextTick()
  }
  sidebar.value?.reveal(active.value)
}

const report = (e: unknown) => {
  error.value = messageOf(e, t)
}

/*
 * A click handler that returns a rejected promise lands here — Vue hands it to
 * the nearest ancestor. Without this, opening a file that could not be opened
 * did nothing at all, and said nothing either. Not stopped: the console keeps
 * its trace.
 */
onErrorCaptured((e) => {
  report(e)
})

/** Full re-read of the vault. Reserved for opening one: it is expensive. */
async function reload() {
  if (!platform.value) return
  try {
    entities.value = await platform.value.vault.lister()
    root.value = await platform.value.vault.root()
    vaultBase.value = await platform.value.shell.urlCoffre()
    await platform.value.index.rebuild(entities.value)
    cleanTabs()
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

/**
 * Applies on-disk changes **one at a time**.
 *
 * Re-reading the whole vault and rebuilding the whole index on every save made
 * the application unusable past a few thousand notes: a keystroke cost
 * thousands of disk reads and SQL inserts.
 */
async function applyEvents(events: VaultEvent[]) {
  if (!platform.value) return
  try {
    for (const event of events) {
      if (event.genre === 'suppression') {
        await platform.value.index.without(event.id)
        entities.value = without(entities.value, event.id)
        continue
      }
      const entity = await platform.value.vault.read(event.id)
      // A file gone between the notification and the read: nothing to do.
      if (!entity) continue
      await platform.value.index.majEntite(entity)
      entities.value = merge(entities.value, entity)
    }
    cleanTabs()
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

/** A note gone from the vault must not leave a ghost tab behind. */
function cleanTabs() {
  const r = reconcileTabs(
    openIds.value,
    active.value,
    entities.value.map((e) => e.id),
  )
  openIds.value = r.openIds
  active.value = r.active
}

/**
 * Switches to a known vault: both the root **and** the index are repointed.
 * Keeping the previous vault's index would make the indicators quietly wrong.
 */
async function openVault(id: string) {
  const vault = settings.value.vaults.find((c) => c.id === id)
  if (!vault) return
  try {
    await platform.value!.vault.open(vault.path)
    await platform.value!.index.utiliser(vault.id)
    await enterVault(vault.id)
  } catch (e) {
    report(e)
  }
}

/**
 * Adds a vault through the native folder picker, then opens it.
 *
 * Through `adoptVault`, like a vault opened from the welcome screen. This
 * used to be a copy of it, and the copy had drifted: no line in the log, and
 * the trail kept — « back » right after adding a vault named a note of the
 * previous one.
 */
async function addVault() {
  try {
    const path = await platform.value!.vault.open()
    if (path) await adoptVault(path)
  } catch (e) {
    report(e)
  }
}

/**
 * What every way into a vault resets, once the index points at it: the tabs,
 * the domain filter, and the trail — another vault's places name notes that
 * are not here.
 */
async function enterVault(id: string) {
  updateSettings({ coffreActif: id })
  openIds.value = []
  active.value = undefined
  activeArea.value = ''
  trail.value = start({ kind: 'view', view: mainView.value })
  await reload()
}

/**
 * Resolves a wikilink target. A link may name a path with or without `.md`,
 * or simply a title — that is the Obsidian convention.
 */
function resolve(target: string): string | undefined {
  const nu = target.replace(/\.md$/i, '')
  return (
    entities.value.find(
      (e) => e.id === target || e.id === `${nu}.md` || e.id.replace(/\.md$/i, '') === nu,
    )?.id ?? entities.value.find((e) => e.title === target)?.id
  )
}

/**
 * Opens a note by identifier, reopening its tab when it has been closed.
 *
 * Reopening is what makes « back » mean what it says: a closed tab is not a
 * reason to refuse to go back there, any more than it is in a browser.
 */
function openNote(id: string) {
  justCreated.value = undefined
  if (!openIds.value.includes(id)) openIds.value = [...openIds.value, id]
  active.value = id
  error.value = undefined
}

function choose(target: string) {
  // Opening anything else ends the « just created » state: coming back to a
  // note later is not creating it again.
  const id = resolve(target)
  if (!id) {
    report(t('app.noNoteMatches', { target }))
    return
  }
  openNote(id)
  record({ kind: 'note', id })
}

/** Opens a note that has just been written, which opens where one can type. */
function chooseNew(id: string) {
  choose(id)
  justCreated.value = id
}

function close(id: string) {
  const i = openIds.value.indexOf(id)
  openIds.value = openIds.value.filter((x) => x !== id)
  if (active.value !== id) return
  // Activate the left neighbour, else the right one, else the view behind.
  active.value = openIds.value[i - 1] ?? openIds.value[i] ?? undefined
  // Recorded, so the trail's head keeps matching what is on screen. Going
  // back from here reopens the tab, as ⌘⇧T does elsewhere.
  record(
    active.value
      ? { kind: 'note', id: active.value }
      : { kind: 'view', view: mainView.value },
  )
}

async function save(entity: Entity) {
  /*
   * Reopening a project is opening a project: the limit applies to a status
   * change as it does to a creation, otherwise it would be sidestepped by
   * creating paused and then reactivating.
   */
  const before = entities.value.find((e) => e.id === entity.id)
  const rouvre =
    entity.type === 'projet' &&
    (entity as { status?: string }).status === 'actif' &&
    (before as { status?: string } | undefined)?.status !== 'actif'
  if (rouvre) {
    const refusal = canOpenProject(entities.value, settings.value.projectLimit, entity.id)
    if (refusal) {
      projectRefusal.value = { refusal, proceed: () => void write(entity) }
      return
    }
  }
  await write(entity)
}

async function write(entity: Entity) {
  try {
    /*
     * Normalisation happens **here**, on the single write path: a note saved
     * from the editor, from the properties or from a checkbox all go through
     * it, and so all get the same treatment.
     */
    const cleaned = settings.value.formatageAuto
      ? { ...entity, content: formatMarkdown(entity.content, settings.value.formatRules) }
      : entity
    /*
     * A settled recurring note **starts again** at its next date instead of
     * disappearing. Done here, on the single write path: ticking from the
     * preview or changing the status in the properties must have the same
     * effect.
     */
    const tail = respawn(cleaned as unknown as Recurring)
    const written = await platform.value!.vault.write(
      tail ? ({ ...cleaned, ...tail } as Entity) : cleaned,
    )
    await platform.value!.index.majEntite(written)
    // Local update rather than a full re-read: the vault watcher is about to
    // fire, so there is no point reloading twice.
    entities.value = merge(entities.value, written)
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

function create(type: EntityType, title: string, folder?: string, templateId?: string) {
  // One more project runs into the limit; everything else goes straight through.
  if (type === 'projet') {
    underLimit(() => void reallyCreate(type, title, folder, templateId))
    return
  }
  void reallyCreate(type, title, folder, templateId)
}

async function reallyCreate(
  type: EntityType,
  title: string,
  folder?: string,
  templateId?: string,
) {
  try {
    const base = newEntity(
      type,
      title,
      entities.value.map((e) => e.id),
      folder,
    )
    const template = templateId
      ? entities.value.find((e) => e.id === templateId)
      : undefined
    const entity = template
      ? { ...base, content: applyTemplate(template.content, { title }) }
      : base
    const written = await platform.value!.vault.write(entity)
    await platform.value!.index.majEntite(written)
    entities.value = merge(entities.value, written)
    void platform.value!.journal.consigner({ kind: 'create', id: written.id })
    chooseNew(written.id)
  } catch (e) {
    report(e)
  }
}

/**
 * A finished recording immediately creates a meeting to carry it: otherwise
 * the audio file would sit orphaned in the vault.
 */
async function onRecorded(path: string) {
  try {
    // A default title is prose, not format: it follows the interface language.
    // The frontmatter's `type: reunion`, on the other hand, never moves.
    const title = i18n.value.t('app.meetingOf', {
      date: new Date().toLocaleDateString(bcp47Tag(i18n.value.locale)),
    })
    const base = newEntity(
      'reunion',
      title,
      entities.value.map((e) => e.id),
    )
    const entity: Entity = { ...base, type: 'reunion', audio: path } as Entity
    const written = await platform.value!.vault.write(entity)
    await platform.value!.index.majEntite(written)
    entities.value = merge(entities.value, written)
    void platform.value!.journal.consigner({ kind: 'create', id: written.id })
    chooseNew(written.id)
  } catch (e) {
    report(e)
  }
}

/**
 * « Aller à », or `null` while closed: what the field starts with — empty for
 * the notes, `>` for the commands. ⌘K and ⇧⌘P from anywhere, Escape to leave.
 */
const paletteOpen = ref<string | null>(null)
const togglePalette = (start: string) =>
  (paletteOpen.value = paletteOpen.value === null ? start : null)

/** The verbs a feature's command may use — few, and all of them the host's. */
const commandContext = (): CommandContext => ({
  platform: platform.value!,
  settings: settings.value,
  note: currentNote.value,
  openView: navigate,
  updateSettings,
  rewrite: (note, content) => save({ ...note, content }),
  undo: undoLast,
  notify: (key, params) => (message.value = i18n.value.t(key, params)),
})

/**
 * The palette's commands: the application's own, then each feature's, then a
 * switch per feature that has one — generated from the registry, so a new
 * feature is reachable from the keyboard without this list changing.
 */
const paletteCommands = computed<RunnableCommand[]>(() => {
  const t = i18n.value.t
  const c = commandContext()
  const out: RunnableCommand[] = [
    ...MAIN_VIEWS.map((v) => ({
      id: `goto:${v.key}`,
      text: t('command.goto', { view: t(v.label) }),
      run: () => navigate(v.key),
    })),
    { id: 'settings', text: t('command.settings'), run: () => navigate('reglages') },
    {
      id: 'whatsNew',
      text: t('command.whatsNew'),
      run: () => (whatsNewSince.value = ''),
    },
    {
      id: 'sidebar',
      text: t('command.toggleSidebar'),
      run: () => updateSettings({ sidebarPliee: !settings.value.sidebarPliee }),
    },
    { id: 'rightPanel', text: t('command.toggleRightPanel'), run: toggleRightPanel },
  ]
  if (active.value) {
    out.push({
      id: 'reveal',
      text: t('command.revealNote'),
      run: () => void revealCurrent(),
    })
  }
  for (const f of FEATURES) {
    if (!enabled(f, settings.value)) continue
    for (const k of f.commands ?? []) {
      if (k.when && !k.when(c)) continue
      out.push({
        id: k.id,
        text: t(k.label),
        run: () => void Promise.resolve(k.run(commandContext())).catch(report),
      })
    }
  }
  for (const f of FEATURES) {
    if (!f.reglage) continue
    const key = f.reglage
    const on = enabled(f, settings.value)
    out.push({
      id: `toggle:${f.id}`,
      text: t(on ? 'command.disable' : 'command.enable', { name: t(f.label) }),
      run: () => updateSettings({ [key]: !on } as Partial<Settings>),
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
  // with the keyboard layout. No editor claims it, so it applies while typing.
  if (e.altKey && e.code === 'KeyB') {
    e.preventDefault()
    toggleRightPanel()
    return
  }
  // ⇧⌘P, the commands — VS Code's. Read on the physical key too: with ⇧ held,
  // `e.key` is « P ». No editor claims it.
  if (e.shiftKey && e.code === 'KeyP') {
    e.preventDefault()
    togglePalette('>')
    return
  }
  if (!windowShortcutApplies(e.key, e.target)) return
  if (e.key === '\\') {
    e.preventDefault()
    updateSettings({ sidebarPliee: !settings.value.sidebarPliee })
  } else if (e.key === 'k' || e.key === 'o') {
    e.preventDefault()
    togglePalette('')
  } else if (e.key === '[' || e.key === 'ArrowLeft') {
    // Both pairs: ⌘[ is the editor's, ⌘← the one a Mac hand reaches for.
    e.preventDefault()
    goBack()
  } else if (e.key === ']' || e.key === 'ArrowRight') {
    e.preventDefault()
    goForward()
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onShortcut)
  const { platform: p, natif: n } = await createPlatform()
  platform.value = p
  natif.value = n
  const vault = settings.value.vaults.find((c) => c.id === settings.value.coffreActif)
  if (vault) {
    await p.vault.open(vault.path).catch(report)
    await p.index.utiliser(vault.id)
  }
  await reload()
  await p.vault.watch(applyEvents)
  await applyWindowContributions()
  void refreshCalendars()
})

/**
 * What features hold at the window level — the quick-capture shortcut today.
 *
 * Each is applied on its own: a combination already taken by the system is a
 * user mistake, not a crash, so it is reported and the others still apply.
 */
async function applyWindowContributions() {
  const p = platform.value
  if (!p) return
  for (const f of FEATURES) {
    if (!f.window) continue
    try {
      await f.window.apply({
        platform: p,
        settings: settings.value,
        enabled: enabled(f, settings.value),
      })
    } catch (e) {
      report(e)
    }
  }
}

watch(
  () =>
    FEATURES.flatMap((f) =>
      f.window
        ? [enabled(f, settings.value), ...f.window.keys.map((k) => settings.value[k])]
        : [],
    ),
  () => void applyWindowContributions(),
  { deep: true },
)

/** Turns a selected passage into an action attached to its source. */
async function createActionFrom(source: Entity, passage: string) {
  try {
    const draft = actionFromNote(passage, {
      id: source.id,
      title: source.title,
      type: source.type,
      project: (source as { project?: string }).project,
    })
    const base = newEntity(
      'action',
      draft.title,
      entities.value.map((e) => e.id),
    )
    const entity = {
      ...base,
      type: 'action',
      origin: 'note',
      project: draft.project,
      content: draft.content,
    } as Entity
    const written = await platform.value!.vault.write(entity)
    await platform.value!.index.majEntite(written)
    entities.value = merge(entities.value, written)
    void platform.value!.journal.consigner({
      kind: 'create',
      id: written.id,
      from: source.id,
    })
    chooseNew(written.id)
  } catch (e) {
    report(e)
  }
}

const vaultBase = ref('')

/**
 * No vault chosen yet. A normal first-run state, never an error — so the
 * welcome screen replaces the whole interface rather than a red banner
 * appearing over an empty dashboard.
 */
const noVault = computed(() => natif.value && !root.value)

/**
 * « What's new ». Holds the version to show releases after — empty for all of
 * them — or `null` while closed.
 *
 * Opens by itself once per version, and never over the welcome screen: the
 * first thing a new user meets is their vault, not a list of changes. Closing
 * it is what marks the version as seen, so a crash before reading it shows it
 * again.
 */
const whatsNewSince = ref<string | null>(null)

let announced = false
watch(
  () => platform.value && !noVault.value,
  (ready) => {
    if (!ready || announced) return
    announced = true
    const seen = settings.value.lastSeenVersion
    if (shouldAnnounce(RELEASES, seen, VERSION)) whatsNewSince.value = seen
  },
  { immediate: true },
)

function closeWhatsNew() {
  whatsNewSince.value = null
  if (settings.value.lastSeenVersion !== VERSION)
    updateSettings({ lastSeenVersion: VERSION })
}

/* ---------------------------------------------------------- l'accueil */

/** The vault being examined, before anything is written to it. */
const candidateVault = ref('')
const candidateNotes = ref<RawNote[]>([])
const reading = ref(false)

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
    const path = await platform.value!.vault.open()
    if (!path) return
    candidateVault.value = path
    reading.value = true
    candidateNotes.value = await platform.value!.vault.inspecterNotes(path)
  } catch (e) {
    report(e)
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
    updateSettings({ projectLimit, cadenceRevue })
    await adoptVault(candidateVault.value)

    for (const p of propositions) {
      const note = entities.value.find((e) => e.id === p.id)
      if (!note) continue
      // An imported project starts **paused**: adopting it active would cross
      // the limit in the first second, and the discipline
      // commencerait par un refusal.
      const champs =
        p.type === 'projet'
          ? { type: 'projet', status: 'en-pause', milestones: [] }
          : { type: 'reunion', date: note.created, participants: [], projects: [] }
      await write({ ...note, ...champs } as Entity)
    }
    candidateVault.value = ''
    candidateNotes.value = []
  } catch (e) {
    report(e)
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
    const plat = platform.value!
    const path = await plat.vault.open()
    if (!path) return
    const entries = await plat.vault.inspect(path)
    if (shapeOf(entries) === 'empty') {
      for (const f of seedFiles(new Date(), i18n.value.locale)) {
        await plat.vault.ecrireBinaire(f.path, encoder.encode(f.content))
      }
    }
    await adoptVault(path)
  } catch (e) {
    report(e)
  }
}

/**
 * Creates a vault full of invented data, for trying the application out.
 *
 * Same guard as `createVault`: an empty folder only. Pouring fake projects
 * over someone's notes is exactly the accident this refusal exists to prevent.
 */
async function createDemoVault() {
  try {
    const plat = platform.value!
    const path = await plat.vault.open()
    if (!path) return
    const entries = await plat.vault.inspect(path)
    if (shapeOf(entries) !== 'empty') {
      report(new DisplayableError('error.demoFolderNotEmpty'))
      return
    }
    for (const f of demoVault(new Date(), i18n.value.locale)) {
      await plat.vault.ecrireBinaire(f.path, encoder.encode(f.content))
    }
    await adoptVault(path)
  } catch (e) {
    report(e)
  }
}

const encoder = new TextEncoder()

/** Records the vault in the settings, points the index at it, and loads it. */
async function adoptVault(path: string) {
  const plat = platform.value!
  const known = settings.value.vaults.find((c) => c.path === path)
  const vault = known ?? {
    id: `c${Date.now().toString(36)}`,
    name: path.split('/').pop() || 'Vault',
    path,
  }
  if (!known) {
    updateSettings({ vaults: [...settings.value.vaults, vault] })
    void plat.journal.consigner({ kind: 'vault', path })
  }
  await plat.index.utiliser(vault.id)
  await enterVault(vault.id)
}

/**
 * Creates real entities from a reviewed extraction.
 *
 * This is the step that closes the loop: while the extraction stayed Markdown,
 * an action coming out of a meeting entered no indicator at all. Each entity
 * points back to its meeting and inherits its project.
 */
async function createFromExtraction(meeting: Meeting, drafts: Draft[]) {
  try {
    const plat = platform.value!
    // The ids created, so the journal can undo the batch.
    const created: string[] = []

    for (const entity of fromDrafts(
      meeting,
      drafts,
      entities.value.map((e) => e.id),
    )) {
      const written = await plat.vault.write(entity)
      await plat.index.majEntite(written)
      entities.value = merge(entities.value, written)
      created.push(written.id)
    }
    if (created.length) {
      void plat.journal.consigner({
        kind: 'extract',
        meeting: meeting.id,
        created: created,
      })
    }
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

/**
 * Writes dropped or pasted files into the vault, then inserts their Markdown.
 * The path stays **relative**: the note remains readable elsewhere.
 */
async function attachFiles(files: File[], insert: (markdown: string) => void) {
  try {
    const pris = new Set<string>()
    const rows: string[] = []
    for (const file of files) {
      const path = attachmentPath(file.type, file.name, pris)
      pris.add(path)
      const bytes = new Uint8Array(await file.arrayBuffer())
      await platform.value!.vault.ecrireBinaire(path, bytes)
      rows.push(attachmentMarkdown(path, file.type, file.name))
    }
    if (rows.length) insert(rows.join('\n\n'))
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

/**
 * Undoes the last logged operation.
 *
 * The decision — what, and whether it still can be — lives in
 * `journal/domain/undo.ts` and is tested there. What is left here is the
 * doing: each repair is the inverse of a path that already exists above.
 */
async function undoLast(): Promise<string | null> {
  const plat = platform.value!
  const entryList = await plat.journal.readEntries()
  const exists = (id: string) => entities.value.some((e) => e.id === id)
  const r = repair(entryList, exists)

  if (isRefusal(r)) return r.reason

  try {
    switch (r.kind) {
      case 'renommer': {
        const note = entities.value.find((e) => e.id === r.de)
        if (!note) return 'stale'
        await renameNote(note, fileName(r.vers), folderOf(r.vers) || undefined)
        break
      }
      case 'recreer': {
        const entity = toEntity(r.id, r.content, new Date().toISOString())
        const written = await plat.vault.write(entity)
        await plat.index.majEntite(written)
        entities.value = merge(entities.value, written)
        break
      }
      case 'retablirDomaine': {
        for (const id of r.notes) {
          const note = entities.value.find((e) => e.id === id)
          if (!note) continue
          const written = await plat.vault.write({ ...note, area: r.area || undefined })
          await plat.index.majEntite(written)
          entities.value = merge(entities.value, written)
        }
        break
      }
      case 'restaurer': {
        for (const change of r.changes) {
          const note = entities.value.find((e) => e.id === change.id)
          const back = note && revert(note, r.field, change)
          if (!back) continue
          const written = await plat.vault.write(back)
          await plat.index.majEntite(written)
          entities.value = merge(entities.value, written)
        }
        break
      }
      case 'retablirTag': {
        for (const id of r.notes) {
          const note = entities.value.find((e) => e.id === id)
          if (!note) continue
          const tags = [...new Set([...note.tags.filter((x) => x !== r.retirer), r.tag])]
          const written = await plat.vault.write({ ...note, tags })
          await plat.index.majEntite(written)
          entities.value = merge(entities.value, written)
        }
        break
      }
      case 'supprimer': {
        for (const id of r.ids) {
          await plat.vault.remove(id)
          await plat.index.without(id)
          entities.value = without(entities.value, id)
          close(id)
        }
        break
      }
    }
    void plat.journal.consigner({
      kind: 'undo',
      quoi: describeOperation(entryList.at(-1)!.op),
    })
    error.value = undefined
    // « 40 notes changed » would still be on screen, now saying the opposite.
    message.value = undefined
    return null
  } catch (e) {
    report(e)
    return 'stale'
  }
}

const fileName = (id: string) => id.split('/').pop()!.replace(/\.md$/i, '')

/* -------------------------------------------------------- bulk gestures */

/**
 * Sets one field on a selection from the sidebar.
 *
 * Written straight to the vault and **not** through `write()`: formatting the
 * body or respawning a recurring action is right for the note one is editing,
 * and a surprise on two hundred notes one only meant to attach. The change is
 * a frontmatter field; nothing else is touched.
 *
 * Returns whether something was written, so the sidebar knows to let go of
 * its selection.
 */
async function bulkSet(ids: string[], field: BulkField, value: string): Promise<boolean> {
  const plat = platform.value!
  const chosen = entities.value.filter((e) => ids.includes(e.id))
  const p = plan(chosen, field, value)
  try {
    for (const entity of p.written) {
      const written = await plat.vault.write(entity)
      await plat.index.majEntite(written)
      entities.value = merge(entities.value, written)
    }
    if (p.changes.length) {
      void plat.journal.consigner({
        kind: 'bulk-set',
        field,
        to: value,
        changes: p.changes,
      })
    }
    error.value = undefined
    // What did not change is said too: « 40 written » on a selection of 60
    // leaves one wondering about the other twenty.
    const tr = i18n.value.t
    message.value = [
      tr('bulk.written', { n: p.written.length }),
      p.unchanged.length ? tr('bulk.unchanged', { n: p.unchanged.length }) : '',
      p.skipped.length ? tr('bulk.skipped', { n: p.skipped.length }) : '',
    ]
      .filter(Boolean)
      .join(' · ')
    return true
  } catch (e) {
    // Notes written before the failure stay written, and are in `entities`;
    // the log only hears of a gesture that went through.
    report(e)
    return false
  }
}

/* ---------------------------------------------------------------- export */

/** Notes about to be exported, or `null`. */
const aExporter = ref<Entity[] | null>(null)

const exportSelection = computed(() =>
  aExporter.value?.length === 1
    ? aExporter.value[0].title
    : `${aExporter.value?.length ?? 0} notes`,
)

function onExport(path: string) {
  // The file is in the vault: the watcher will not see it, it is not a
  // `.md`. So we say so explicitly.
  error.value = undefined
  message.value = i18n.value.t('export.written', { path })
}

/* --------------------------------------------------- la limite de projets */

/**
 * The refusal in flight: what was being attempted, and what has to be freed
 * first. `null` when nothing is blocked.
 */
const projectRefusal = ref<{ refusal: Refusal; proceed: () => void } | null>(null)

/**
 * Runs `action` unless the project limit says no.
 *
 * The check lives in `domain/creation.ts`, so no path into the application
 * can route around it — creating from the button, from a template or from an
 * extraction all come through here.
 */
function underLimit(action: () => void, except?: string) {
  const refusal = canOpenProject(entities.value, settings.value.projectLimit, except)
  if (!refusal) {
    action()
    return
  }
  projectRefusal.value = { refusal, proceed: action }
}

/**
 * Carries on without freeing anything — `warn` mode only.
 *
 * The refusal was shown, with its list and its reason; what is refused here
 * is the finality, not the reminder.
 */
function passLimit() {
  const proceed = projectRefusal.value?.proceed
  projectRefusal.value = null
  proceed?.()
}

/** Pauses a project, then resumes what the limit had interrupted. */
async function freeProject(id: string) {
  const projet = entities.value.find((e) => e.id === id)
  const proceed = projectRefusal.value?.proceed
  projectRefusal.value = null
  if (projet) await save({ ...projet, status: 'en-pause' } as Entity)
  proceed?.()
}

/* ----------------------------------------------------------------- review */

/**
 * Settles one item of the review.
 *
 * Goes through `save()` like any other edit — so formatting, recurrence and
 * the index all apply. A review that wrote by a side door would drift from
 * what the rest of the application does.
 */
function settleFromReview(id: string, patch: Record<string, unknown>) {
  const note = entities.value.find((e) => e.id === id)
  if (!note) return
  // A `select` reset to empty means nothing: we do not inadvertently detach
  // a note we have just attached.
  if ('project' in patch && !patch.project) return
  void save({ ...note, ...patch } as Entity)
}

/**
 * Records that the review happened.
 *
 * Its **absence** is an indicator (ADR-0014), so the date has to be written
 * even when nothing was settled: a review that found nothing is still a
 * review, and the most reassuring kind.
 */
function finishReview() {
  updateSettings({ derniereRevue: new Date().toISOString().slice(0, 10) })
  navigate('tableau')
}

/* ------------------------------------------------------------- entretien */

const orphans = ref<string[]>([])

/**
 * Lists attachments nothing points at.
 *
 * Computed on demand rather than kept current: it walks the whole vault, and
 * nothing depends on it being fresh between two visits to the view.
 */
async function surveyOrphans() {
  try {
    const fileList = await platform.value!.vault.listerFichiers()
    orphans.value = chercherOrphelins(
      fileList,
      entities.value.map((e) => e.content),
      entities.value
        .map((e) => (e as { audio?: string }).audio)
        .filter((a): a is string => !!a),
    )
  } catch (e) {
    report(e)
  }
}

/**
 * Archives notes: a **move**, so their inbound links are rewritten, exactly as
 * for any other move. That reuse is the reason archiving is a folder and not
 * a flag.
 */
async function archive(ids: string[]) {
  for (const id of ids) {
    const note = entities.value.find((e) => e.id === id)
    if (!note || isArchived(id)) continue
    const target = archivePath(id)
    await renameNote(note, note.title, folderOf(target) || undefined)
  }
}

async function deleteFiles(paths: string[]) {
  try {
    for (const path of paths) await platform.value!.vault.remove(path)
    orphans.value = orphans.value.filter((f) => !paths.includes(f))
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

async function deleteNote(id: string) {
  try {
    // The content is read **before** the deletion: it is what makes the
    // operation undoable from inside the application.
    const before = entities.value.find((e) => e.id === id)
    await platform.value!.vault.remove(id)
    await platform.value!.index.without(id)
    entities.value = without(entities.value, id)
    close(id)
    trail.value = forget(trail.value, id)
    void platform.value!.journal.consigner({
      kind: 'delete',
      id,
      content: before ? toFile(before) : undefined,
    })
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

/**
 * Renames a note and, when its path changes, **rewrites every link pointing at
 * it**. Without that rewrite, moving a note would silently break every
 * reference to it.
 */
async function renameNote(entity: Entity, title: string, folder?: string) {
  try {
    const plat = platform.value!
    const pris = entities.value.filter((e) => e.id !== entity.id).map((e) => e.id)
    const newId = freeId(entity.type, title, pris, folder)
    const deplace = newId !== entity.id

    if (!deplace) {
      const written = await plat.vault.write({ ...entity, title })
      await plat.index.majEntite(written)
      entities.value = merge(entities.value, written)
      void plat.journal.consigner({ kind: 'rename', id: entity.id, to: newId, links: [] })
      error.value = undefined
      return
    }

    // Collect the referrers BEFORE moving: afterwards the index can no longer
    // find them under the old identifier.
    const referents = await plat.index.backlinks(entity.id)

    const written = await plat.vault.write({ ...entity, id: newId, title })
    await plat.vault.remove(entity.id)
    await plat.index.without(entity.id)
    await plat.index.majEntite(written)
    entities.value = merge(without(entities.value, entity.id), written)
    trail.value = renameIn(trail.value, entity.id, newId)

    /*
     * Both halves of a reference, gathered before anything is written.
     *
     * The body comes from the index, which only knows about wikilinks; the
     * fields come from the in-memory list, because `projet:` is a path and
     * never was a link. A note can refer through both, so it is collected
     * once and written once: two writes would see the second overwrite the
     * first with a copy made before it.
     */
    const pending = new Map<string, Entity>()
    for (const referent of referents) {
      const content = replaceLinks(referent.content, entity.id, newId)
      if (content !== referent.content) pending.set(referent.id, { ...referent, content })
    }
    for (const other of entities.value) {
      if (other.id === newId) continue
      const moved = retarget(pending.get(other.id) ?? other, entity.id, newId)
      if (moved) pending.set(moved.id, moved)
    }

    const rewritten: string[] = []
    for (const update of pending.values()) {
      const saved = await plat.vault.write(update)
      await plat.index.majEntite(saved)
      entities.value = merge(entities.value, saved)
      rewritten.push(saved.id)
    }

    void plat.journal.consigner({
      kind: folderOf(entity.id) === folderOf(newId) ? 'rename' : 'move',
      id: entity.id,
      to: newId,
      links: rewritten,
    })

    openIds.value = openIds.value.map((id) => (id === entity.id ? newId : id))
    if (active.value === entity.id) active.value = newId
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

/**
 * Renames or merges a tag across the whole vault. An empty target removes it.
 * Only the notes actually concerned are rewritten.
 */
async function renameTagEverywhere(depuis: string, vers: string) {
  try {
    const touched = entities.value.filter((e) => e.tags.includes(depuis))
    for (const e of touched) {
      const written = await platform.value!.vault.write({
        ...e,
        tags: renameTag(e.tags, depuis, vers),
      })
      await platform.value!.index.majEntite(written)
      entities.value = merge(entities.value, written)
    }
    if (touched.length) {
      void platform.value!.journal.consigner(
        vers.trim()
          ? {
              kind: 'tag-rename',
              from: depuis,
              to: vers.trim(),
              notes: touched.map((e) => e.id),
            }
          : { kind: 'tag-delete', from: depuis, notes: touched.map((e) => e.id) },
      )
    }
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

/**
 * Moves a domain across the vault: rename, merge, split or remove.
 *
 * One function for the four, because they are one write. `ids` is what makes
 * a split possible — without it the only question one can ask is « rename
 * everything », and « ORS is actually three applications » has no answer.
 */
async function setAreaEverywhere(from: string, to: string, ids?: string[]) {
  try {
    const touched = entities.value.filter(
      (e) => (e.area ?? '').trim() === from && (!ids || ids.includes(e.id)),
    )
    for (const e of touched) {
      // `undefined`, never `''`: an empty string would write `domaine:` with
      // nothing after it, and that is a value, not an absence.
      const written = await platform.value!.vault.write({ ...e, area: to || undefined })
      await platform.value!.index.majEntite(written)
      entities.value = merge(entities.value, written)
    }
    if (touched.length) {
      void platform.value!.journal.consigner({
        kind: 'area-set',
        from,
        to,
        notes: touched.map((e) => e.id),
      })
    }
    // The filter was pointing at a domain that no longer exists.
    if (activeArea.value === from && !ids) activeArea.value = to
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

const knownTags = computed(() => tagInventory(entities.value).map((t) => t.tag))

const calendarEvents = ref<CalendarEvent[]>([])
const calendarErrors = ref<string[]>([])
/** Epoch of the last successful fetch, shown in the agenda. */
const calendarLoaded = ref<number | null>(null)

/**
 * Fetches the active calendars over a two-month window.
 *
 * One failing calendar does not stop the others: its error is collected
 * separately and shown in the agenda, where it is useful.
 */
async function refreshCalendars() {
  const p = platform.value
  if (!p) return
  const activeOnes = settings.value.calendriers.filter((c) => c.active && c.url)
  if (!activeOnes.length) {
    calendarEvents.value = []
    calendarErrors.value = []
    return
  }

  const depuis = new Date()
  depuis.setDate(depuis.getDate() - 7)
  const jusqu = new Date()
  jusqu.setMonth(jusqu.getMonth() + 2)

  const all: CalendarEvent[] = []
  const errors: string[] = []
  for (const c of activeOnes) {
    try {
      all.push(...parseIcs(await p.calendrier.recuperer(c.url), c.name, depuis, jusqu))
    } catch (e) {
      errors.push(`${c.name} : ${messageOf(e, t)}`)
    }
  }
  calendarEvents.value = all
  calendarErrors.value = errors
  calendarLoaded.value = Date.now()
}

/**
 * Keeps the agenda current without asking for it.
 *
 * Two triggers, one rule: a minute tick, and the window regaining focus. The
 * second matters more in practice — one comes back to the application after a
 * meeting was moved, and the agenda should already know.
 */
/**
 * Today, re-read by the tick below.
 *
 * Without it, an application left open for a week keeps answering the
 * question it was asked on the first day: `Date.now()` read inside a
 * `computed` is not a dependency, so nothing ever invalidates it.
 */
const today = ref(isoDay(new Date()))
provideToday(today)

function mayNeedRefresh() {
  const jour = isoDay(new Date())
  if (jour !== today.value) today.value = jour
  if (needsRefresh(calendarLoaded.value, Date.now(), settings.value.calendrierMinutes)) {
    void refreshCalendars()
  }
}

const tic = setInterval(mayNeedRefresh, 60_000)
const auRetour = () => {
  if (document.visibilityState === 'visible') mayNeedRefresh()
}
document.addEventListener('visibilitychange', auRetour)
window.addEventListener('focus', mayNeedRefresh)
onBeforeUnmount(() => {
  clearInterval(tic)
  document.removeEventListener('visibilitychange', auRetour)
  window.removeEventListener('focus', mayNeedRefresh)
})

watch(
  () => settings.value.calendriers,
  () => void refreshCalendars(),
  { deep: true },
)

const allTemplates = computed(() => survey(entities.value))
const templateBlocks = computed(() =>
  blockTemplates(allTemplates.value).map((m) => ({
    id: m.id,
    name: m.name,
    content: m.content,
  })),
)

const folders = computed(() => existingFolders(entities.value.map((e) => e.id)))

onBeforeUnmount(() => window.removeEventListener('keydown', onShortcut))

const tabs = computed(() =>
  openIds.value
    .map((id) => entities.value.find((e) => e.id === id))
    .filter((e): e is Entity => e !== undefined),
)
const currentNote = computed(() => entities.value.find((e) => e.id === active.value))
</script>

<template>
  <Accueil
    v-if="platform && noVault"
    :native="natif"
    :notes="candidateNotes"
    :path="candidateVault"
    :loading="reading"
    @open-existing="openExisting"
    @create-new="createVault"
    @create-demo="createDemoVault"
    @terminer="finishOnboarding"
    @cancel="cancelOnboarding"
  />

  <div v-else-if="platform" class="flex h-full">
    <Sidebar
      v-if="!settings.sidebarPliee"
      ref="sidebar"
      :entities="visibleEntities"
      :index="platform.index"
      :selected="active"
      :view-active="mainView"
      :bulk-set="bulkSet"
      @choose="choose"
      @navigate="navigate"
      @update-settings="updateSettings"
    />

    <div class="flex min-w-0 flex-1 flex-col">
      <!--
        Three zones, and a rule for each: on the left what moves one about, in
        the middle where one is, on the right what one does. They used to be
        one row of fifteen controls in no order, and the row did not fit: the
        window may be shrunk to 720 px, nearly everything in it was
        `shrink-0`, and nothing wrapped — so the settings button and the badge
        were pushed past the right edge, out of reach, at the size the
        application itself allows.

        `flex-wrap` is the net under that. At the default 1100 px it never
        fires; narrower, the row breaks rather than spilling.
      -->
      <header
        class="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-bordure px-4 py-2"
      >
        <!-- ------------------------------------------------ getting about -->
        <div class="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte disabled:opacity-30 disabled:hover:bg-transparent"
            :disabled="atStart"
            :title="t('app.goBack')"
            @click="goBack"
          >
            ‹
          </button>
          <button
            type="button"
            class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte disabled:opacity-30 disabled:hover:bg-transparent"
            :disabled="atEnd"
            :title="t('app.goForward')"
            @click="goForward"
          >
            ›
          </button>
          <button
            type="button"
            class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
            :title="t(settings.sidebarPliee ? 'app.showSidebar' : 'app.hideSidebar')"
            @click="updateSettings({ sidebarPliee: !settings.sidebarPliee })"
          >
            {{ settings.sidebarPliee ? '▸' : '◂' }}
          </button>
          <button
            type="button"
            v-if="active"
            class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
            :title="t('app.revealCurrentNote')"
            @click="revealCurrent"
          >
            ◎
          </button>
          <button
            type="button"
            class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
            :title="t('palette.open')"
            @click="paletteOpen = ''"
          >
            ⌕
          </button>
        </div>

        <span class="h-4 w-px shrink-0 bg-bordure" />

        <!-- ------------------------------------------------- where one is -->
        <!--
          `flex-1` and **no** `min-w-0`: the zone takes the free space so the
          actions sit right, but a flex item allowed to shrink past its own
          content would let these — all `shrink-0` — spill over the actions
          instead of sending the row to a second line. The path inside carries
          the `min-w-0`, because the path is the one thing here that may give
          ground.
        -->
        <div class="flex flex-1 items-center gap-2">
          <!-- v-html: the logo, an SVG of ours, inlined at build time -->
          <span class="shrink-0 text-doux" :title="t('app.cairn')" v-html="logo" />
          <Coffres
            v-if="natif && settings.vaults.length"
            :vaults="settings.vaults"
            :active="settings.coffreActif"
            @open="openVault"
            @add="addVault"
          />
          <!--
            The path, only when no vault picker is there to say the same
            thing. The picker carries the name and its menu the path; printing
            the path beside it was the one fact said twice in a row that had
            no room for it.
          -->
          <p v-else class="min-w-0 truncate font-mono text-xs text-doux">
            {{ root ?? t('app.noVaultOpen') }}
          </p>
          <Contexte
            :entities="entities"
            :active="activeArea"
            @change="activeArea = $event"
          />
          <!--
            The badge, only when it carries something. « Tauri » was printed
            on every launch and told nobody anything; the mock adapter is the
            state worth seeing, because then nothing is written to disk.
          -->
          <span
            v-if="!natif"
            class="shrink-0 rounded-full bg-alerte-fond px-2 py-0.5 text-xs font-medium text-alerte"
            :title="t('app.mockAdapterHint')"
            >{{
              t('app.mockAdapter')
            }}</span
          >
        </div>

        <!-- --------------------------------------------------- doing things -->
        <div class="ml-auto flex shrink-0 items-center gap-2">
          <NouvelleNote :folders="folders" :templates="allTemplates" @create="create" />
          <Enregistreur
            v-if="settings.audio"
            :audio="platform.audio"
            @finished="onRecorded"
          />
          <button
            type="button"
            class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
            :title="t('app.settings')"
            @click="navigate('reglages')"
          >
            ⚙
          </button>
        </div>
      </header>

      <Onglets :tabs="tabs" :active="active" @activate="choose" @close="close" />

      <p
        v-if="error"
        class="shrink-0 border-b border-erreur-bordure bg-erreur-fond px-4 py-2 text-sm text-erreur"
      >
        {{ error }}
      </p>

      <button
        type="button"
        v-else-if="message"
        class="shrink-0 border-b border-bordure px-4 py-2 text-left text-sm text-doux hover:bg-survol"
        @click="message = undefined"
      >
        {{ message }}
      </button>

      <div class="flex min-h-0 flex-1">
        <main class="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <NoteVue
            v-if="currentNote"
            ref="noteView"
            :key="currentNote.id"
            :entity="currentNote"
            :entities="entities"
            :known-tags="knownTags"
            :platform="platform"
            :blocks="templateBlocks"
            :base="vaultBase"
            :just-created="currentNote.id === justCreated"
            @choose="choose"
            @attach="attachFiles"
            @create-from-extraction="createFromExtraction"
            @exporter="aExporter = currentNote ? [currentNote] : []"
            @save="save"
            @rename="(t, d) => renameNote(currentNote!, t, d)"
            @remove="deleteNote(currentNote!.id)"
            @action-from-selection="createActionFrom(currentNote!, $event)"
          />
          <Recherche
            v-else-if="mainView === 'recherche'"
            :index="platform.index"
            :embedder="settings.rechercheSemantique ? platform.embedder : undefined"
            :entities="visibleEntities"
            :context="activeArea"
            :bulk-set="bulkSet"
            @choose="choose"
          />
          <Agenda
            v-else-if="mainView === 'agenda'"
            :entities="visibleEntities"
            :events="calendarEvents"
            :errors="calendarErrors"
            :loaded-at="calendarLoaded"
            @choose="choose"
            @refresh="refreshCalendars"
          />
          <Gantt
            v-else-if="mainView === 'gantt'"
            :entities="visibleEntities"
            @choose="choose"
          />
          <Decisions
            v-else-if="mainView === 'decisions'"
            :entities="visibleEntities"
            @choose="choose"
          />
          <Revue
            v-else-if="mainView === 'review'"
            :entities="entities"
            :dormant-threshold="settings.dormantThreshold"
            :project-limit="settings.projectLimit"
            :last="settings.derniereRevue"
            @regler="settleFromReview"
            @terminer="finishReview"
            @choose="choose"
          />

          <!--
          The vault's housekeeping page. Tags and domains were in the toolbar,
          beside « new note » and the recorder; they are not of that register
          — renaming a tag everywhere, splitting a domain in three, are
          sitting-down jobs — and they belong next to archiving and the
          orphaned attachments.
        -->
          <Entretien
            v-else-if="mainView === 'entretien'"
            :entities="entities"
            :orphans="orphans"
            :seuil="settings.seuilArchive"
            @archive="archive"
            @delete-files="deleteFiles"
            @choose="choose"
          >
            <GestionTags inline :entities="entities" @rename="renameTagEverywhere" />
            <Domaines inline :entities="entities" @apply="setAreaEverywhere" />
          </Entretien>

          <ReglagesPanneau
            v-else-if="mainView === 'reglages'"
            :journal="platform!.journal"
            :entities="entities"
            :index="platform!.index"
            :embedder="platform!.embedder"
            :settings="settings"
            @update="updateSettings"
            @reset="settings = { ...DEFAULTS, lastSeenVersion: settings.lastSeenVersion }"
            @whats-new="whatsNewSince = ''"
            @cancel="async (r) => r(await undoLast())"
          />

          <TableauDeBord
            v-else
            :entities="visibleEntities"
            @choose="choose"
            @review="navigate('review')"
          >
            <Resume :entities="visibleEntities" @agenda="navigate('agenda')" />
          </TableauDeBord>
        </main>

        <template v-if="currentNote">
          <NotePanel
            v-if="!settings.panneauDroitPlie"
            :entity="currentNote"
            :index="platform.index"
            @choose="choose"
            @heading="noteView?.goToHeading($event)"
            @fold="toggleRightPanel"
          />
          <!-- Folded, it leaves a rail: a panel one can only bring back by a
             shortcut is a panel one forgets exists. -->
          <button
            v-else
            type="button"
            class="w-5 shrink-0 border-l border-bordure text-sm text-faible hover:bg-survol hover:text-texte"
            :title="t('panel.show')"
            @click="toggleRightPanel"
          >
            ◂
          </button>
        </template>
      </div>
    </div>

    <!--
      Overlays, outside the chain of views: inserted between two `v-else-if`,
      they cut it in two — and the final `v-else`, the dashboard, then hung
      off their condition.
    -->
    <ExportPanneau
      v-if="aExporter"
      :notes="aExporter"
      :selection="exportSelection"
      :index="platform!.index"
      :vault="platform!.vault"
      :base="vaultBase"
      :fences="paperFences(FEATURES, settings)"
      @close="aExporter = null"
      @ecrit="onExport"
    />

    <LimiteProjets
      v-if="projectRefusal"
      :refusal="projectRefusal.refusal"
      :mode="settings.projectLimitMode"
      @liberer="freeProject"
      @passer="passLimit"
      @cancel="projectRefusal = null"
    />

    <!--
      « Aller à ». Takes the area-filtered vault, like the sidebar: the filter
      is a lens one chose, and a palette that saw through it would be a way of
      forgetting it was on.
    -->
    <Palette
      v-if="paletteOpen !== null"
      :entities="visibleEntities"
      :commands="paletteCommands"
      :initial="paletteOpen"
      @choose="choose"
      @close="paletteOpen = null"
    />

    <WhatsNew
      v-if="whatsNewSince !== null"
      :since="whatsNewSince"
      @close="closeWhatsNew"
    />
  </div>
</template>
