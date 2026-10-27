<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { createPlatform } from './adapters'
import { tagInventory, renameTag } from './domain/fields'
import { fusionner, reconcileTabs, without } from './domain/vault'
import {
  parseIcs,
  needsRefresh,
  type CalendarEvent,
} from './features/calendar/domain/calendar'
import { actionBody, type Draft } from './features/extraction/domain/entities'
import { attachmentPath, attachmentMarkdown } from './domain/attachments'
import { applyTemplate, templates as survey, blockTemplates } from './domain/templates'
import { demoVault } from './domain/demo'
import { ErreurAffichable } from './domain/errors'
import { seedFiles, shapeOf } from './domain/onboarding'
import { actionFromNote, existingFolders, freeId, newEntity } from './domain/creation'
import { replaceLinks } from './domain/rename'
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
import { provideSettings } from './ui/settings-context'
import Enregistreur from './features/audio/ui/Recorder.vue'
import GestionTags from './ui/TagManager.vue'
import ReglagesPanneau from './ui/Settings.vue'
import NoteVue from './ui/NoteView.vue'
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
import TableauDeBord from './ui/Dashboard.vue'
import { useT } from './ui/i18n-context'
import { bcp47Tag, resolveLocale, translator } from './domain/i18n'
import { catalogue } from './i18n'
import { toEntity, toFile } from './domain/frontmatter'
import { formater } from './features/formatting/domain/format'
import fr from './i18n/fr'
import { messageDe } from './domain/errors'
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
 * `systeme` follows the operating system through the webview. The vault's own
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
/**
 * Area of work filtering the views. `''` means all, `__sans` means unassigned.
 *
 * `entites` stays **complete**: wikilink resolution and the index must see the
 * whole vault, otherwise a link to a note in another area would break.
 */
const activeArea = ref('')

const visibleEntities = computed(() => {
  if (!activeArea.value) return entities.value
  if (activeArea.value === '__sans') return entities.value.filter((e) => !e.area)
  return entities.value.filter((e) => e.area === activeArea.value)
})

type VuePrincipale =
  | 'tableau'
  | 'review'
  | 'agenda'
  | 'gantt'
  | 'decisions'
  | 'recherche'
  | 'reglages'
  | 'entretien'
const mainView = ref<VuePrincipale>('tableau')

function navigate(v: VuePrincipale) {
  mainView.value = v
  active.value = undefined
  // Le relevé des orphans parcourt tout le coffre : on ne le fait qu'en
  // arrivant sur la vue qui l'affiche.
  if (v === 'entretien') void surveyOrphans()
}
const sidebar = ref<InstanceType<typeof Sidebar>>()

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
  sidebar.value?.reveler(active.value)
}

const signaler = (e: unknown) => {
  error.value = messageDe(e, t)
}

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
    signaler(e)
  }
}

/**
 * Applies on-disk changes **one at a time**.
 *
 * Re-reading the whole vault and rebuilding the whole index on every save made
 * the application unusable past a few thousand notes: a keystroke cost
 * thousands of disk reads and SQL inserts.
 */
async function applyEvents(evenements: VaultEvent[]) {
  if (!platform.value) return
  try {
    for (const evenement of evenements) {
      if (evenement.genre === 'suppression') {
        await platform.value.index.without(evenement.id)
        entities.value = without(entities.value, evenement.id)
        continue
      }
      const entity = await platform.value.vault.read(evenement.id)
      // A file gone between the notification and the read: nothing to do.
      if (!entity) continue
      await platform.value.index.majEntite(entity)
      entities.value = fusionner(entities.value, entity)
    }
    cleanTabs()
    error.value = undefined
  } catch (e) {
    signaler(e)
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
    updateSettings({ coffreActif: vault.id })
    openIds.value = []
    active.value = undefined
    activeArea.value = ''
    await reload()
  } catch (e) {
    signaler(e)
  }
}

/** Adds a vault through the native folder picker, then opens it. */
async function addVault() {
  try {
    const path = await platform.value!.vault.open()
    if (!path) return
    const connu = settings.value.vaults.find((c) => c.path === path)
    const vault = connu ?? {
      id: `c${Date.now().toString(36)}`,
      name: path.split('/').pop() || 'Coffre',
      path,
    }
    if (!connu) updateSettings({ vaults: [...settings.value.vaults, vault] })
    await platform.value!.index.utiliser(vault.id)
    updateSettings({ coffreActif: vault.id })
    openIds.value = []
    active.value = undefined
    activeArea.value = ''
    await reload()
  } catch (e) {
    signaler(e)
  }
}

/**
 * Resolves a wikilink target. A link may name a path with or without `.md`,
 * or simply a title — that is the Obsidian convention.
 */
function resolve(cible: string): string | undefined {
  const nu = cible.replace(/\.md$/i, '')
  return (
    entities.value.find(
      (e) => e.id === cible || e.id === `${nu}.md` || e.id.replace(/\.md$/i, '') === nu,
    )?.id ?? entities.value.find((e) => e.title === cible)?.id
  )
}

function choose(cible: string) {
  const id = resolve(cible)
  if (!id) {
    signaler(`Aucune note ne correspond à « ${cible} ».`)
    return
  }
  if (!openIds.value.includes(id)) openIds.value = [...openIds.value, id]
  active.value = id
  error.value = undefined
}

function close(id: string) {
  const i = openIds.value.indexOf(id)
  openIds.value = openIds.value.filter((x) => x !== id)
  if (active.value === id) {
    // Activate the left neighbour, else the right one, else the dashboard.
    active.value = openIds.value[i - 1] ?? openIds.value[i] ?? undefined
  }
}

async function save(entity: Entity) {
  /*
   * Rouvrir un projet est ouvrir un projet : la limite s'applique au
   * changement de statut comme à la création, sans quoi elle se contournerait
   * en créant en pause puis en réactivant.
   */
  const avant = entities.value.find((e) => e.id === entity.id)
  const rouvre =
    entity.type === 'projet' &&
    (entity as { status?: string }).status === 'actif' &&
    (avant as { status?: string } | undefined)?.status !== 'actif'
  if (rouvre) {
    const refus = canOpenProject(entities.value, settings.value.projectLimit, entity.id)
    if (refus) {
      refusProjet.value = { refus, reprendre: () => void ecrire(entity) }
      return
    }
  }
  await ecrire(entity)
}

async function ecrire(entity: Entity) {
  try {
    /*
     * La normalisation se fait **ici**, sur le chemin unique de l'écriture :
     * une note enregistrée depuis l'éditeur, depuis les propriétés ou depuis
     * une case à cocher passe toute par là, et reçoit donc le même traitement.
     */
    const propre = settings.value.formatageAuto
      ? { ...entity, content: formater(entity.content, settings.value.formatRules) }
      : entity
    /*
     * Une note récurrente réglée **repart** à sa date next au lieu de
     * disparaître. Fait ici, sur le chemin unique de l'écriture : cocher
     * depuis l'aperçu ou changer le statut dans les propriétés doivent avoir
     * le même effet.
     */
    const suite = respawn(propre as unknown as Recurring)
    const ecrite = await platform.value!.vault.write(
      suite ? ({ ...propre, ...suite } as Entity) : propre,
    )
    await platform.value!.index.majEntite(ecrite)
    // Local update rather than a full re-read: the vault watcher is about to
    // fire, so there is no point reloading twice.
    entities.value = fusionner(entities.value, ecrite)
    error.value = undefined
  } catch (e) {
    signaler(e)
  }
}

function create(type: EntityType, title: string, folder?: string, templateId?: string) {
  // Un projet de plus se heurte à la limite ; le reste passe directement.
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
    const ecrite = await platform.value!.vault.write(entity)
    await platform.value!.index.majEntite(ecrite)
    entities.value = fusionner(entities.value, ecrite)
    void platform.value!.journal.consigner({ kind: 'create', id: ecrite.id })
    choose(ecrite.id)
  } catch (e) {
    signaler(e)
  }
}

/**
 * A finished recording immediately creates a meeting to carry it: otherwise
 * the audio file would sit orphaned in the vault.
 */
async function onRecorded(path: string) {
  try {
    // Un titre par défaut est de la prose, pas du format : il suit la langue
    // de l'interface. Le `type: reunion` du frontmatter, lui, ne bouge jamais.
    const title = i18n.value.t('app.reunionDu', {
      date: new Date().toLocaleDateString(bcp47Tag(i18n.value.locale)),
    })
    const base = newEntity(
      'reunion',
      title,
      entities.value.map((e) => e.id),
    )
    const entity: Entity = { ...base, type: 'reunion', audio: path } as Entity
    const ecrite = await platform.value!.vault.write(entity)
    await platform.value!.index.majEntite(ecrite)
    entities.value = fusionner(entities.value, ecrite)
    void platform.value!.journal.consigner({ kind: 'create', id: ecrite.id })
    choose(ecrite.id)
  } catch (e) {
    signaler(e)
  }
}

/** ⌘\\ folds and unfolds the sidebar, as in most editors. */
function onShortcut(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
    e.preventDefault()
    updateSettings({ sidebarPliee: !settings.value.sidebarPliee })
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onShortcut)
  const { platform: p, natif: n } = await createPlatform()
  platform.value = p
  natif.value = n
  const vault = settings.value.vaults.find((c) => c.id === settings.value.coffreActif)
  if (vault) {
    await p.vault.open(vault.path).catch(signaler)
    await p.index.utiliser(vault.id)
  }
  await reload()
  await p.vault.watch(applyEvents)
  await updateCaptureShortcut()
  void refreshCalendars()
})

/** Registers or unregisters the global shortcut according to the settings. */
async function updateCaptureShortcut() {
  const p = platform.value
  if (!p) return
  try {
    if (settings.value.captureRapide)
      await p.capture.activate(settings.value.raccourciCapture)
    else await p.capture.desactiver()
    error.value = undefined
  } catch (e) {
    // A combination already taken by the system is a user mistake, not a
    // crash: we say so and the application carries on.
    signaler(e)
  }
}

watch(
  () => [settings.value.captureRapide, settings.value.raccourciCapture],
  () => void updateCaptureShortcut(),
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
    const ecrite = await platform.value!.vault.write(entity)
    await platform.value!.index.majEntite(ecrite)
    entities.value = fusionner(entities.value, ecrite)
    void platform.value!.journal.consigner({
      kind: 'create',
      id: ecrite.id,
      from: source.id,
    })
    choose(ecrite.id)
  } catch (e) {
    signaler(e)
  }
}

const vaultBase = ref('')

/**
 * No vault chosen yet. A normal first-run state, never an error — so the
 * welcome screen replaces the whole interface rather than a red banner
 * appearing over an empty dashboard.
 */
const noVault = computed(() => natif.value && !root.value)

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
    signaler(e)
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
      // Un projet importé démarre **en pause** : l'adopter actif ferait
      // franchir la limite dès la première seconde, et la discipline
      // commencerait par un refus.
      const champs =
        p.type === 'projet'
          ? { type: 'projet', status: 'en-pause', milestones: [] }
          : { type: 'reunion', date: note.created, participants: [], projects: [] }
      await ecrire({ ...note, ...champs } as Entity)
    }
    candidateVault.value = ''
    candidateNotes.value = []
  } catch (e) {
    signaler(e)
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
    signaler(e)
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
      signaler(new ErreurAffichable('erreur.demoDossierOccupe'))
      return
    }
    for (const f of demoVault(new Date(), i18n.value.locale)) {
      await plat.vault.ecrireBinaire(f.path, encoder.encode(f.content))
    }
    await adoptVault(path)
  } catch (e) {
    signaler(e)
  }
}

const encoder = new TextEncoder()

/** Records the vault in the settings, points the index at it, and loads it. */
async function adoptVault(path: string) {
  const plat = platform.value!
  const known = settings.value.vaults.find((c) => c.path === path)
  const vault = known ?? {
    id: `c${Date.now().toString(36)}`,
    name: path.split('/').pop() || 'Coffre',
    path,
  }
  if (!known) {
    updateSettings({ vaults: [...settings.value.vaults, vault] })
    void plat.journal.consigner({ kind: 'vault', path })
  }
  await plat.index.utiliser(vault.id)
  updateSettings({ coffreActif: vault.id })
  openIds.value = []
  active.value = undefined
  activeArea.value = ''
  await reload()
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
    const project = meeting.projects[0]
    // Taken identifiers are tracked locally: entities created inside this loop
    // are not in `entites` yet.
    const pris = new Set(entities.value.map((e) => e.id))
    // Les identifiants créés, pour que le journal puisse défaire le lot.
    const creees: string[] = []

    for (const draft of drafts) {
      const base = newEntity(draft.genre, draft.title, pris)
      pris.add(base.id)

      const entity = (
        draft.genre === 'action'
          ? {
              ...base,
              type: 'action',
              status: 'a-faire',
              origin: 'reunion',
              meeting: meeting.id,
              project,
              due: draft.due,
              content: actionBody(draft, meeting),
            }
          : {
              ...base,
              type: 'decision',
              date: meeting.date,
              meeting: meeting.id,
              project,
              context: draft.context,
              choice: draft.choice,
              consequences: draft.consequences,
              content: `Issu de [[${meeting.id.replace(/\.md$/i, '')}]].\n`,
            }
      ) as Entity

      const ecrite = await plat.vault.write(entity)
      await plat.index.majEntite(ecrite)
      entities.value = fusionner(entities.value, ecrite)
      creees.push(ecrite.id)
    }
    if (creees.length) {
      void plat.journal.consigner({
        kind: 'extract',
        meeting: meeting.id,
        created: creees,
      })
    }
    error.value = undefined
  } catch (e) {
    signaler(e)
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
      const octets = new Uint8Array(await file.arrayBuffer())
      await platform.value!.vault.ecrireBinaire(path, octets)
      rows.push(attachmentMarkdown(path, file.type, file.name))
    }
    if (rows.length) insert(rows.join('\n\n'))
    error.value = undefined
  } catch (e) {
    signaler(e)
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
  const entrees = await plat.journal.lire()
  const existe = (id: string) => entities.value.some((e) => e.id === id)
  const r = repair(entrees, existe)

  if (isRefusal(r)) return r.raison

  try {
    switch (r.kind) {
      case 'renommer': {
        const note = entities.value.find((e) => e.id === r.de)
        if (!note) return 'perime'
        await renameNote(note, fileName(r.vers), folderOf(r.vers) || undefined)
        break
      }
      case 'recreer': {
        const entity = toEntity(r.id, r.contenu, new Date().toISOString())
        const ecrite = await plat.vault.write(entity)
        await plat.index.majEntite(ecrite)
        entities.value = fusionner(entities.value, ecrite)
        break
      }
      case 'retablirTag': {
        for (const id of r.notes) {
          const note = entities.value.find((e) => e.id === id)
          if (!note) continue
          const tags = [...new Set([...note.tags.filter((x) => x !== r.retirer), r.tag])]
          const ecrite = await plat.vault.write({ ...note, tags })
          await plat.index.majEntite(ecrite)
          entities.value = fusionner(entities.value, ecrite)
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
      quoi: describeOperation(entrees.at(-1)!.op),
    })
    error.value = undefined
    return null
  } catch (e) {
    signaler(e)
    return 'perime'
  }
}

const fileName = (id: string) => id.split('/').pop()!.replace(/\.md$/i, '')

/* ---------------------------------------------------------------- export */

/** Notes about to be exported, or `null`. */
const aExporter = ref<Entity[] | null>(null)

const exportSelection = computed(() =>
  aExporter.value?.length === 1
    ? aExporter.value[0].title
    : `${aExporter.value?.length ?? 0} notes`,
)

function onExport(chemin: string) {
  // Le fichier est dans le coffre : le surveillant ne le verra pas, il n'est
  // pas en `.md`. On le dit donc explicitement.
  error.value = undefined
  message.value = i18n.value.t('export.ecrit', { chemin })
}

/* --------------------------------------------------- la limite de projets */

/**
 * The refusal in flight: what was being attempted, and what has to be freed
 * first. `null` when nothing is blocked.
 */
const refusProjet = ref<{ refus: Refusal; reprendre: () => void } | null>(null)

/**
 * Runs `action` unless the project limit says no.
 *
 * The check lives in `domain/creation.ts`, so no path into the application
 * can route around it — creating from the button, from a template or from an
 * extraction all come through here.
 */
function underLimit(action: () => void, sauf?: string) {
  const refus = canOpenProject(entities.value, settings.value.projectLimit, sauf)
  if (!refus) {
    action()
    return
  }
  refusProjet.value = { refus, reprendre: action }
}

/** Pauses a project, then resumes what the limit had interrupted. */
async function freeProject(id: string) {
  const projet = entities.value.find((e) => e.id === id)
  const reprendre = refusProjet.value?.reprendre
  refusProjet.value = null
  if (projet) await save({ ...projet, status: 'en-pause' } as Entity)
  reprendre?.()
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
  // Un `select` remis à vide ne veut rien dire : on ne détache pas par
  // inadvertance une note qu'on vient de rattacher.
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
    const fichiers = await platform.value!.vault.listerFichiers()
    orphans.value = chercherOrphelins(
      fichiers,
      entities.value.map((e) => e.content),
      entities.value
        .map((e) => (e as { audio?: string }).audio)
        .filter((a): a is string => !!a),
    )
  } catch (e) {
    signaler(e)
  }
}

/**
 * Archives notes: a **move**, so their inbound links are rewritten, exactly as
 * for any other move. That reuse is the reason archiving is a folder and not
 * a flag.
 */
async function archiver(ids: string[]) {
  for (const id of ids) {
    const note = entities.value.find((e) => e.id === id)
    if (!note || isArchived(id)) continue
    const cible = archivePath(id)
    await renameNote(note, note.title, folderOf(cible) || undefined)
  }
}

async function deleteFiles(chemins: string[]) {
  try {
    for (const chemin of chemins) await platform.value!.vault.remove(chemin)
    orphans.value = orphans.value.filter((f) => !chemins.includes(f))
    error.value = undefined
  } catch (e) {
    signaler(e)
  }
}

async function deleteNote(id: string) {
  try {
    // Le contenu est relevé **avant** la suppression : c'est lui qui rend
    // l'opération annulable depuis l'application.
    const avant = entities.value.find((e) => e.id === id)
    await platform.value!.vault.remove(id)
    await platform.value!.index.without(id)
    entities.value = without(entities.value, id)
    close(id)
    void platform.value!.journal.consigner({
      kind: 'delete',
      id,
      contenu: avant ? toFile(avant) : undefined,
    })
    error.value = undefined
  } catch (e) {
    signaler(e)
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
      const ecrite = await plat.vault.write({ ...entity, title })
      await plat.index.majEntite(ecrite)
      entities.value = fusionner(entities.value, ecrite)
      void plat.journal.consigner({ kind: 'rename', id: entity.id, to: newId, links: [] })
      error.value = undefined
      return
    }

    // Collect the referrers BEFORE moving: afterwards the index can no longer
    // find them under the old identifier.
    const referents = await plat.index.retroliens(entity.id)

    const ecrite = await plat.vault.write({ ...entity, id: newId, title })
    await plat.vault.remove(entity.id)
    await plat.index.without(entity.id)
    await plat.index.majEntite(ecrite)
    entities.value = fusionner(without(entities.value, entity.id), ecrite)

    const rewritten: string[] = []
    for (const referent of referents) {
      const content = replaceLinks(referent.content, entity.id, newId)
      if (content === referent.content) continue
      const update = await plat.vault.write({ ...referent, content })
      await plat.index.majEntite(update)
      entities.value = fusionner(entities.value, update)
      rewritten.push(update.id)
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
    signaler(e)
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
      const ecrite = await platform.value!.vault.write({
        ...e,
        tags: renameTag(e.tags, depuis, vers),
      })
      await platform.value!.index.majEntite(ecrite)
      entities.value = fusionner(entities.value, ecrite)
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
    signaler(e)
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

  const tous: CalendarEvent[] = []
  const erreurs: string[] = []
  for (const c of activeOnes) {
    try {
      tous.push(...parseIcs(await p.calendrier.recuperer(c.url), c.name, depuis, jusqu))
    } catch (e) {
      erreurs.push(`${c.name} : ${messageDe(e, t)}`)
    }
  }
  calendarEvents.value = tous
  calendarErrors.value = erreurs
  calendarLoaded.value = Date.now()
}

/**
 * Keeps the agenda current without asking for it.
 *
 * Two triggers, one rule: a minute tick, and the window regaining focus. The
 * second matters more in practice — one comes back to the application after a
 * meeting was moved, and the agenda should already know.
 */
function mayNeedRefresh() {
  if (
    needsRefresh(calendarLoaded.value, Date.now(), settings.value.calendrierMinutes)
  ) {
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
    :chemin="candidateVault"
    :chargement="reading"
    @open-existing="openExisting"
    @create-new="createVault"
    @create-demo="createDemoVault"
    @terminer="finishOnboarding"
    @annuler="cancelOnboarding"
  />

  <div v-else-if="platform" class="flex h-full">
    <Sidebar
      v-if="!settings.sidebarPliee"
      ref="sidebar"
      :entities="visibleEntities"
      :index="platform.index"
      :selected="active"
      :view-active="mainView"
      @choose="choose"
      @navigate="navigate"
    />

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex shrink-0 items-center gap-3 border-b border-bordure px-4 py-2">
        <button
          class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
          :title="`${settings.sidebarPliee ? 'Afficher' : 'Masquer'} le panneau latéral (⌘\\)`"
          @click="updateSettings({ sidebarPliee: !settings.sidebarPliee })"
        >
          {{ settings.sidebarPliee ? '▸' : '◂' }}
        </button>
        <button
          v-if="active"
          class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
          :title="t('app.afficherLaNoteCouranteDans')"
          @click="revealCurrent"
        >
          ◎
        </button>
        <!-- v-html : le logo, un SVG à nous, inclus à la compilation -->
        <span class="shrink-0 text-doux" :title="t('app.cairn')" v-html="logo" />
        <Coffres
          v-if="natif && settings.vaults.length"
          :vaults="settings.vaults"
          :active="settings.coffreActif"
          @open="openVault"
          @add="addVault"
        />
        <Contexte
          :entities="entities"
          :active="activeArea"
          @change="activeArea = $event"
        />
        <p class="truncate font-mono text-xs text-doux">
          {{ root ?? 'aucun coffre ouvert' }}
        </p>
        <div class="ml-auto flex shrink-0 items-center gap-2">
          <NouvelleNote :folders="folders" :templates="allTemplates" @create="create" />
          <GestionTags :entities="entities" @rename="renameTagEverywhere" />
          <Enregistreur
            v-if="settings.audio"
            :audio="platform.audio"
            @finished="onRecorded"
          />
          <button
            class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
            :title="t('app.reglages')"
            @click="navigate('reglages')"
          >
            ⚙
          </button>
        </div>
        <span
          class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
          :class="natif ? 'bg-succes-fond text-succes' : 'bg-actif text-texte'"
          >{{ natif ? 'Tauri' : 'adaptateur factice' }}</span
        >
      </header>

      <Onglets :tabs="tabs" :active="active" @activate="active = $event" @close="close" />

      <p
        v-if="error"
        class="shrink-0 border-b border-erreur-bordure bg-erreur-fond px-4 py-2 text-sm text-erreur"
      >
        {{ error }}
      </p>

      <button
        v-else-if="message"
        class="shrink-0 border-b border-bordure px-4 py-2 text-left text-sm text-doux hover:bg-survol"
        @click="message = undefined"
      >
        {{ message }}
      </button>

      <main class="min-h-0 flex-1 overflow-y-auto">
        <NoteVue
          v-if="currentNote"
          :key="currentNote.id"
          :entity="currentNote"
          :entities="entities"
          :known-tags="knownTags"
          :platform="platform"
          :blocks="templateBlocks"
          :base="vaultBase"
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
          @choose="choose"
        />
        <Agenda
          v-else-if="mainView === 'agenda'"
          :entities="visibleEntities"
          :evenements="calendarEvents"
          :erreurs="calendarErrors"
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

        <Entretien
          v-else-if="mainView === 'entretien'"
          :entities="entities"
          :orphans="orphans"
          :seuil="settings.seuilArchive"
          @archiver="archiver"
          @delete-files="deleteFiles"
          @choose="choose"
        />

        <ReglagesPanneau
          v-else-if="mainView === 'reglages'"
          :journal="platform!.journal"
          :entities="entities"
          :index="platform!.index"
          :embedder="platform!.embedder"
          :settings="settings"
          @update="updateSettings"
          @reset="settings = { ...DEFAULTS }"
          @annuler="async (r) => r(await undoLast())"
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
    </div>

    <!--
      Surimpressions, hors de la chaîne de vues : insérées entre deux
      `v-else-if`, elles la coupaient en deux — et le `v-else` final, le
      tableau de bord, se rattachait alors à leur condition.
    -->
    <ExportPanneau
      v-if="aExporter"
      :notes="aExporter"
      :selection="exportSelection"
      :index="platform!.index"
      :vault="platform!.vault"
      :base="vaultBase"
      @fermer="aExporter = null"
      @ecrit="onExport"
    />

    <LimiteProjets
      v-if="refusProjet"
      :refus="refusProjet.refus"
      @liberer="freeProject"
      @annuler="refusProjet = null"
    />
  </div>
</template>
