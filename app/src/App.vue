<script setup lang="ts">
/**
 * The application's root: it owns the state of the open vault and the
 * write path, and assembles the rest.
 *
 * Each block that stands on its own lives in `ui/app/` as a composable —
 * navigation, palette and shortcuts, gestures across the vault, the welcome
 * screen, the project limit, the calendars, « What's new ». What stays here is
 * what they all share: the vault, its tabs, and how a note is written.
 */
import {
  computed,
  nextTick,
  onErrorCaptured,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { createPlatform } from './adapters'
import { tagInventory } from './domain/fields'
import { merge, reconcileTabs, without } from './domain/vault'
import { resolveAll, resolveReferences } from './domain/references'
import { type Draft, fromDrafts } from './features/extraction/domain/entities'
import { attachmentPath, attachmentMarkdown } from './domain/attachments'
import { applyTemplate, templates as survey, blockTemplates } from './domain/templates'
import {
  actionFromNote,
  existingFolders,
  newEntity,
  canOpenProject,
} from './domain/creation'
import type { Entity, Meeting, EntityType } from './domain/types'
import {
  apply,
  load,
  DEFAULTS,
  save as enregistrerReglages,
  type Settings,
} from './domain/settings'
import type { VaultEvent, Platform } from './ports'
import { provideI18n } from './ui/i18n-context'
import { provideSettings } from './ui/settings-context'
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
import { FEATURES, paperFences } from './features'
import type { MainView } from './domain/views'
import { start, type Place } from './domain/history'
import TableauDeBord from './ui/Dashboard.vue'
import { bcp47Tag, resolveLocale, translator, type Translator } from './domain/i18n'
import { catalogue } from './i18n'
import { formatMarkdown } from './features/formatting/domain/format'
import fr from './i18n/fr'
import { messageOf } from './domain/errors'
import { respawn, type Recurring } from './features/recurrence/domain/recurrence'
import Entretien from './features/housekeeping/ui/Housekeeping.vue'
import Revue from './features/review/ui/Review.vue'
import LimiteProjets from './features/review/ui/LimiteProjets.vue'
import ExportPanneau from './features/export/ui/Export.vue'
import Accueil from './ui/Onboarding.vue'
import { persist, type VaultState } from './ui/app/vault-state'
import { useNavigation } from './ui/app/navigation'
import { useCalendars } from './ui/app/calendars'
import { useProjectLimit } from './ui/app/project-limit'
import { useOnboarding } from './ui/app/onboarding'
import { useVaultGestures } from './ui/app/vault-gestures'
import { usePalette } from './ui/app/palette'
import { useWhatsNew } from './ui/app/whats-new'
import { useWindowContributions } from './ui/app/window-contributions'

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

/**
 * This component's own translator. Read from `i18n`, **not** from `useT()`:
 * the root cannot inject what it provides itself, so `useT()` here fell back
 * to the French catalogue whatever the chosen language.
 */
const t: Translator = (key, params) => i18n.value.t(key, params)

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

const report = (e: unknown) => {
  error.value = messageOf(e, t)
}

const state: VaultState = { platform, entities, error, message, t, report }

/** Identifiers of the open notes, in tab order. */
const openIds = ref<string[]>([])
const active = ref<string>()
/** The note written a moment ago, which opens where one can type. */
const justCreated = ref<string>()
/**
 * Area of work filtering the views. `''` means all, `__sans` means unassigned.
 *
 * `entities` stays **complete**: wikilink resolution and the index must see the
 * whole vault, otherwise a link to a note in another area would break.
 */
const activeArea = ref('')

const visibleEntities = computed(() => {
  if (!activeArea.value) return entities.value
  if (activeArea.value === '__sans') return entities.value.filter((e) => !e.area)
  return entities.value.filter((e) => e.area === activeArea.value)
})

const mainView = ref<MainView>('tableau')

/* ------------------------------------------------------------- navigation */

const { trail, atStart, atEnd, goBack, goForward, record } = useNavigation(land)

/** Applies a place **without** recording it — which is all back and forward do. */
function land(p: Place) {
  if (p.kind === 'view') showView(p.view)
  else openNote(p.id)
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

/*
 * A click handler that returns a rejected promise lands here — Vue hands it to
 * the nearest ancestor. Without this, opening a file that could not be opened
 * did nothing at all, and said nothing either. Not stopped: the console keeps
 * its trace.
 */
onErrorCaptured((e) => {
  report(e)
})

/* ---------------------------------------------------------------- the vault */

const vaultBase = ref('')

/** Full re-read of the vault. Reserved for opening one: it is expensive. */
async function reload() {
  if (!platform.value) return
  try {
    // A subject written as a link (`[[refonte]]`) is resolved to its path
    // before anything reads it — the index included.
    entities.value = resolveAll(await platform.value.vault.lister())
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
      const read = await platform.value.vault.read(event.id)
      // A file gone between the notification and the read: nothing to do.
      if (!read) continue
      const ids = entities.value.map((e) => e.id)
      const entity = resolveReferences(
        read,
        ids.includes(read.id) ? ids : [...ids, read.id],
      )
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
 * No vault chosen yet. A normal first-run state, never an error — so the
 * welcome screen replaces the whole interface rather than a red banner
 * appearing over an empty dashboard.
 */
const noVault = computed(() => natif.value && !root.value)

/* ----------------------------------------------------------------- the tabs */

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

const tabs = computed(() =>
  openIds.value
    .map((id) => entities.value.find((e) => e.id === id))
    .filter((e): e is Entity => e !== undefined),
)
const currentNote = computed(() => entities.value.find((e) => e.id === active.value))

/* ----------------------------------------------------------- the write path */

const { projectRefusal, underLimit, passLimit, freeProject } = useProjectLimit(
  entities,
  settings,
  save,
)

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
    // Local update rather than a full re-read: the vault watcher is about to
    // fire, so there is no point reloading twice.
    await persist(state, tail ? ({ ...cleaned, ...tail } as Entity) : cleaned)
    error.value = undefined
  } catch (e) {
    report(e)
  }
}

/** Writes a new note, logs its creation, and opens it where one can type. */
async function createAndOpen(entity: Entity, from?: string) {
  const written = await persist(state, entity)
  void platform.value!.journal.consigner(
    from ? { kind: 'create', id: written.id, from } : { kind: 'create', id: written.id },
  )
  chooseNew(written.id)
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
    await createAndOpen(
      template ? { ...base, content: applyTemplate(template.content, { title }) } : base,
    )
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
    const title = t('app.meetingOf', {
      date: new Date().toLocaleDateString(bcp47Tag(i18n.value.locale)),
    })
    const base = newEntity(
      'reunion',
      title,
      entities.value.map((e) => e.id),
    )
    await createAndOpen({ ...base, type: 'reunion', audio: path } as Entity)
  } catch (e) {
    report(e)
  }
}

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
    await createAndOpen(entity, source.id)
  } catch (e) {
    report(e)
  }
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
      const written = await persist(state, entity)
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

/* -------------------------------------------------------------- composables */

const {
  renameNote,
  renameTagEverywhere,
  setAreaEverywhere,
  bulkSet,
  deleteNote,
  undoLast,
  orphans,
  surveyOrphans,
  archive,
  deleteFiles,
} = useVaultGestures(state, { openIds, active, close, trail, activeArea })

const {
  candidateVault,
  candidateNotes,
  reading,
  openExisting,
  finishOnboarding,
  cancelOnboarding,
  createVault,
  createDemoVault,
} = useOnboarding(state, {
  updateSettings,
  adoptVault,
  write,
  locale: () => i18n.value.locale,
})

const { calendarEvents, calendarErrors, calendarLoaded, refreshCalendars } = useCalendars(
  platform,
  settings,
  t,
)

const { whatsNewSince, closeWhatsNew, openWhatsNew } = useWhatsNew(
  () => !!platform.value && !noVault.value,
  settings,
  updateSettings,
)

const { paletteOpen, paletteCommands } = usePalette(state, {
  settings,
  updateSettings,
  currentNote,
  navigate,
  save,
  undo: undoLast,
  openWhatsNew,
  toggleRightPanel,
  revealCurrent,
  goBack,
  goForward,
})

const { applyWindowContributions } = useWindowContributions(platform, settings, report)

onMounted(async () => {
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
  message.value = t('export.written', { path })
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

/* ---------------------------------------------- what the template derives */

const knownTags = computed(() => tagInventory(entities.value).map((t) => t.tag))

const allTemplates = computed(() => survey(entities.value))
const templateBlocks = computed(() =>
  blockTemplates(allTemplates.value).map((m) => ({
    id: m.id,
    name: m.name,
    content: m.content,
  })),
)

const folders = computed(() => existingFolders(entities.value.map((e) => e.id)))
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
