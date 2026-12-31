<script setup lang="ts">
import { computed, defineAsyncComponent, h, reactive, ref, watch } from 'vue'
import { isProject, type Entity, type Project, type Meeting } from '../domain/types'
import type { Draft } from '../features/extraction/domain/entities'
import { insertOutput } from '../domain/render'
import type { Platform } from '../ports'
import Apercu from './Preview.vue'
import Proprietes from './Properties.vue'
import { openingMode } from '../domain/settings'
import { useSettings } from './settings-context'
import { noteContributions, FEATURES } from '../features'
import { useT } from './i18n-context'
import { messageOf } from '../domain/errors'
import { toggleTask } from '../domain/tasks'
import {
  parse,
  idList,
  type Anchor,
  type Diagnostic,
} from '../features/formatting/domain/lint'
import type { OutlineEntry } from '../domain/outline'
import Diagnostics from '../features/formatting/ui/Diagnostics.vue'
import NoteHeader from './note/NoteHeader.vue'
import RenamePanel from './note/RenamePanel.vue'
import DeleteConfirm from './note/DeleteConfirm.vue'
import RepoBar from './note/RepoBar.vue'
import Backlinks from './note/Backlinks.vue'
import type { Mode } from './note/modes'

const t = useT()

/**
 * Neither Milkdown nor CodeMirror is needed at startup: both load on demand.
 *
 * The failure used to say « it could not be loaded » and nothing else, which
 * is the same as saying nothing: a missing dependency, a dev server that has
 * not re-bundled since an install, and a genuine bug in the editor all read
 * alike. `onError` keeps the reason, and the message carries it.
 */
const loadErrors = reactive<Record<string, string>>({})

const lazyEditor = (key: string, labelKey: string, loader: () => Promise<unknown>) =>
  defineAsyncComponent({
    loader: loader as never,
    onError: (e, _retry, fail) => {
      loadErrors[key] = e instanceof Error ? `${e.message}` : String(e)
      fail()
    },
    errorComponent: {
      render: () =>
        h('div', { class: 'py-4 text-sm' }, [
          h(
            'p',
            { class: 'text-erreur' },
            t('noteView.loadFailed', { quoi: t(labelKey) }),
          ),
          loadErrors[key]
            ? h(
                'pre',
                {
                  class:
                    'mt-2 overflow-x-auto whitespace-pre-wrap rounded-md border border-erreur-bordure bg-erreur-fond p-3 text-xs text-erreur',
                },
                loadErrors[key],
              )
            : null,
        ]),
    },
  })

const BlockEditor = lazyEditor(
  'blocks',
  'noteView.blockEditor',
  () => import('./BlockEditor.vue'),
)
const Editor = lazyEditor(
  'source',
  'noteView.sourceEditor',
  () => import('./SourceEditor.vue'),
)

const props = defineProps<{
  entity: Entity
  entities: Entity[]
  knownTags: string[]
  /**
   * The whole platform rather than one port per feature.
   *
   * The registered features pick the ports they need from it; listing them
   * here would mean editing this signature every time a feature is added —
   * exactly what the register exists to avoid.
   */
  platform: Platform
  blocks: { id: string; name: string; content: string }[]
  /** Base URL of the vault, used to resolve relative images. */
  base?: string
  /** This note was written a moment ago, so it opens where one can type. */
  justCreated?: boolean
}>()
const emit = defineEmits<{
  choose: [target: string]
  save: [entity: Entity]
  rename: [title: string, folder?: string]
  remove: []
  actionDepuisSelection: [passage: string]
  attach: [files: File[], insert: (markdown: string) => void]
  createFromExtraction: [meeting: Meeting, drafts: Draft[]]
  exporter: []
}>()

const settings = useSettings()
const mode = ref<Mode>(openingMode(settings.value.modeNoteDefaut, !!props.justCreated))

const dropHover = ref(false)

/** Appends Markdown to the body, after a blank line. */
function insert(markdown: string) {
  const corps = `${brouillon.value.replace(/\s*$/, '')}\n\n${markdown}\n`
  brouillon.value = corps
  emit('save', { ...props.entity, content: corps } as Entity)
}

function onDrop(e: DragEvent) {
  dropHover.value = false
  const files = [...(e.dataTransfer?.files ?? [])]
  if (files.length) emit('attach', files, insert)
}

function onPaste(e: ClipboardEvent) {
  const files = [...(e.clipboardData?.items ?? [])]
    .filter((i) => i.kind === 'file')
    .map((i) => i.getAsFile())
    .filter((f): f is File => f !== null)
  // Do not intercept an ordinary text paste.
  if (!files.length) return
  e.preventDefault()
  emit('attach', files, insert)
}

/** Floating bar offered on a text selection inside the note. */
const selected = ref<{ text: string; haut: number; gauche: number } | null>(null)
const corps = ref<HTMLElement>()

function onSelection() {
  const sel = window.getSelection()
  const text = sel?.toString().trim() ?? ''
  // No bar on a plain click, nor on a selection outside the body.
  if (!sel || !text || sel.rangeCount === 0) {
    selected.value = null
    return
  }
  const rect = sel.getRangeAt(0).getBoundingClientRect()
  if (!corps.value?.contains(sel.anchorNode)) {
    selected.value = null
    return
  }
  selected.value = { text, haut: rect.top, gauche: rect.left + rect.width / 2 }
}

function createAction() {
  if (!selected.value) return
  emit('actionDepuisSelection', selected.value.text)
  selected.value = null
  window.getSelection()?.removeAllRanges()
}

const renaming = ref(false)
const confirmation = ref(false)

function applyRename(title: string, folder?: string) {
  emit('rename', title, folder)
  renaming.value = false
}
const brouillon = ref(props.entity.content)
const enregistre = ref(true)
const backlinks = ref<Entity[]>([])
const backlinkError = ref<string>()

let timer: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.entity.id,
  async (id) => {
    brouillon.value = props.entity.content
    enregistre.value = true
    try {
      backlinks.value = await props.platform.index.backlinks(id)
      backlinkError.value = undefined
    } catch (e) {
      backlinks.value = []
      backlinkError.value = messageOf(e, t)
    }
  },
  { immediate: true },
)

/** Debounced save: written after a pause in typing, not on every keystroke. */
function onInput(content: string) {
  brouillon.value = content
  enregistre.value = false
  clearTimeout(timer)
  timer = setTimeout(() => {
    emit('save', { ...props.entity, content })
    enregistre.value = true
  }, 600)
}

/** A cell's output is written back into the note (ADR-0003), so it persists. */
function onOutput(end: number, text: string) {
  const content = insertOutput(brouillon.value, end, text)
  brouillon.value = content
  emit('save', { ...props.entity, content })
}

/**
 * The transcript goes into the body under a heading of its own, not into the
 * frontmatter: an hour of meeting has no business in metadata. A previous
 * transcript is replaced.
 */
function onTranscription(markdown: string) {
  const corps = replaceSection(brouillon.value, 'Transcription', markdown)
  brouillon.value = corps
  emit('save', {
    ...props.entity,
    content: corps,
    transcribedAt: new Date().toISOString().slice(0, 10),
  } as Entity)
}

/** Inserts or replaces a level-2 section in the body. */
function replaceSection(corps: string, title: string, content: string): string {
  const block = `## ${title}\n\n${content}\n`
  const pattern = new RegExp(`^## ${title}\\s*$[\\s\\S]*?(?=^## |\\s*$)`, 'm')
  return pattern.test(corps)
    ? corps.replace(pattern, block)
    : `${corps.replace(/\s*$/, '')}\n\n${block}`
}

/**
 * Ticks or unticks a task straight from the preview.
 *
 * The note is saved immediately: a checkbox is a one-click act, and leaving it
 * pending behind the deferred save would make the state on screen disagree
 * with the state on disk for as long as one keeps reading.
 */
function toggleOneTask(line: number) {
  const corps = toggleTask(brouillon.value, line)
  if (corps === brouillon.value) return
  brouillon.value = corps
  emit('save', { ...props.entity, content: corps } as Entity)
}

function confirmDeletion() {
  emit('remove')
  confirmation.value = false
}

function onExtraction(markdown: string) {
  const corps = replaceSection(brouillon.value, 'Compte rendu', markdown)
  brouillon.value = corps
  emit('save', { ...props.entity, content: corps } as Entity)
}

/** The transcript read back from the body: that is what the engine gets. */
const transcriptionText = computed(() => {
  const m = brouillon.value.match(/^## Transcription\s*$([\s\S]*?)(?=^## |\s*$)/m)
  return m ? m[1].trim() : ''
})

const projectWithRepo = computed(() =>
  isProject(props.entity) && props.entity.repo ? (props.entity as Project) : undefined,
)

/**
 * What the registered features see, and the handlers they may call.
 *
 * Handlers are passed as `onEvent` props rather than template listeners: that
 * is what lets this view bind a component it does not name.
 */
/**
 * What the linter has to say about this note.
 *
 * Computed from the draft rather than from the saved entity: typing a link
 * should stop being flagged as soon as it points somewhere, not one save
 * later.
 */
const diagnostics = computed(() =>
  settings.value.lintNotes
    ? parse(brouillon.value, {
        existing: idList(props.entities.map((e) => e.id)),
      })
    : [],
)

/**
 * The diagnostic one asked to be taken to.
 *
 * Handed to whichever editor is open, which replays it when it is ready: the
 * editors are lazy, and the order usually arrives at the very moment the mode
 * changes. A fresh object on every click, so asking twice works twice.
 */
const goTo = ref<{ line: number | null; anchor: Anchor } | null>(null)

function locate(d: Diagnostic) {
  // Nothing to search for — an empty checkbox is a shape, not a text. Only
  // the source editor can place it, by its line.
  if (d.anchor.kind === 'none') mode.value = 'source'
  else if (mode.value === 'apercu') mode.value = 'edition'
  goTo.value = { ...d }
}

const preview = ref<{ reveal: (id: string) => Promise<void> }>()

/**
 * Goes to a heading of the outline, **in the mode that is open**.
 *
 * Unlike a diagnostic, nothing here is to be fixed: reading the plan of a
 * note and being thrown into an editor for it would be the wrong answer. The
 * preview scrolls; an editor receives the same order a diagnostic gives it.
 */
function goToHeading(e: OutlineEntry) {
  if (mode.value === 'apercu') return preview.value?.reveal(e.id)
  goTo.value = { line: e.line, anchor: { kind: 'heading', text: e.text, nth: e.nth } }
}

defineExpose({ goToHeading })

const apports = computed(() =>
  noteContributions(FEATURES, {
    entity: props.entity,
    entities: props.entities,
    mode: mode.value,
    settings: settings.value,
    platform: props.platform,
    transcription: transcriptionText.value,
    events: {
      onTranscribed: onTranscription as never,
      onExtracted: onExtraction as never,
      onCreate: ((drafts: never) =>
        emit('createFromExtraction', props.entity as Meeting, drafts)) as never,
    },
  }),
)
</script>

<template>
  <article class="mx-auto w-full px-8 py-6" :style="{ maxWidth: 'var(--largeur-texte)' }">
    <NoteHeader
      v-model:mode="mode"
      :entity="entity"
      :platform="platform"
      :saved="enregistre"
      @rename="renaming = true"
      @exporter="emit('exporter')"
      @remove="confirmation = true"
    />

    <RenamePanel
      v-if="renaming"
      :key="entity.id"
      :entity="entity"
      @apply="applyRename"
      @cancel="renaming = false"
    />

    <DeleteConfirm
      v-if="confirmation"
      :title="entity.title"
      @confirm="confirmDeletion"
      @cancel="confirmation = false"
    />

    <RepoBar
      v-if="projectWithRepo?.repo && mode === 'apercu'"
      :repo="projectWithRepo.repo"
      :platform="platform"
    />

    <Diagnostics :diagnostics="diagnostics" :mode="mode" @locate="locate" />

    <!--
      The sections contributed by the features. This view knows none of them
      by name: it renders the registry.
    -->
    <component :is="a.component" v-for="a in apports" :key="a.id" v-bind="a.props" />

    <div
      v-if="selected"
      class="fixed z-40 -translate-x-1/2 -translate-y-full pb-1"
      :style="{ top: `${selected.haut}px`, left: `${selected.gauche}px` }"
    >
      <button
        type="button"
        class="rounded-md border border-bordure bg-surface px-2.5 py-1 text-xs shadow-lg hover:bg-survol"
        @click="createAction"
      >
        {{ t('noteView.newAction') }}
      </button>
    </div>

    <Proprietes
      v-if="mode === 'apercu'"
      :entity="entity"
      :entities="entities"
      :known-tags="knownTags"
      @update="emit('save', { ...entity, ...$event } as Entity)"
    />

    <!-- biome-ignore lint/a11y/noStaticElementInteractions: this is the note's
      body, not a control. It listens for a released selection, a paste and a
      file drop — three gestures that have no keyboard equivalent by nature,
      and `@keyup` is already bound for the selection made with the arrows. -->
    <div
      ref="corps"
      class="relative rounded-lg"
      :class="dropHover ? 'outline-2 outline-dashed outline-lien' : ''"
      @mouseup="onSelection"
      @keyup="onSelection"
      @paste="onPaste"
      @dragover.prevent="dropHover = true"
      @dragleave="dropHover = false"
      @drop.prevent="onDrop"
    >
      <p
        v-if="dropHover"
        class="pointer-events-none absolute inset-x-0 top-2 text-center text-xs text-lien"
      >
        {{ t('noteView.dropToAttach') }}
      </p>
      <BlockEditor
        v-if="mode === 'edition'"
        :content="brouillon"
        :note-id="entity.id"
        :base="base"
        :blocks="blocks"
        :go-to="goTo"
        @update="onInput"
        @choose="emit('choose', $event)"
        @open-url="platform.shell.ouvrirUrl($event)"
      />
      <Editor
        v-else-if="mode === 'source'"
        :content="brouillon"
        :note-id="entity.id"
        :go-to="goTo"
        @update="onInput"
      />
      <Apercu
        v-else-if="mode === 'apercu'"
        ref="preview"
        :content="brouillon"
        :index="platform.index"
        :runner="platform.runner"
        :vault-variables="settings.variables"
        :note-variables="entity.variables"
        :base="base"
        @task="toggleOneTask"
        @choose="emit('choose', $event)"
        @open-url="platform.shell.ouvrirUrl($event)"
        @output="onOutput"
      />
    </div>

    <Backlinks
      v-if="settings.panneauDroitPlie"
      :backlinks="backlinks"
      :error="backlinkError"
      @choose="emit('choose', $event)"
    />
  </article>
</template>
