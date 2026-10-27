<script setup lang="ts">
import { computed, defineAsyncComponent, h, ref, watch } from 'vue'
import { isProject, type Entity, type Project, type Meeting } from '../domain/types'
import type { Esquisse } from '../features/extraction/domain/entities'
import { insererSortie } from '../domain/render'
import type { Platform } from '../ports'
import Apercu from './Preview.vue'
import Proprietes from './Properties.vue'
import { useReglages } from './settings-context'
import { apportsNote, FONCTIONNALITES } from '../features'
import { useT } from './i18n-context'
import { messageDe } from '../domain/errors'
import { basculerTache } from '../domain/tasks'
import { analyser, identifiants } from '../features/formatting/domain/lint'
import Diagnostics from '../features/formatting/ui/Diagnostics.vue'

const t = useT()

// Neither Milkdown nor CodeMirror is needed at startup: loaded on demand.
// `errorComponent` keeps a failed load from leaving an empty area.
const echec = (quoi: string) => ({
  render: () =>
    h(
      'p',
      { class: 'py-4 text-sm text-erreur' },
      `${quoi} n'a pas pu être chargé. Basculer sur un autre mode.`,
    ),
})
const EditeurBloc = defineAsyncComponent({
  loader: () => import('./BlockEditor.vue'),
  errorComponent: echec("L'éditeur par blocs"),
})
const Editeur = defineAsyncComponent({
  loader: () => import('./SourceEditor.vue'),
  errorComponent: echec("L'éditeur source"),
})

const props = defineProps<{
  entity: Entity
  entities: Entity[]
  tagsConnus: string[]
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
}>()
const emit = defineEmits<{
  choose: [cible: string]
  save: [entity: Entity]
  rename: [title: string, folder?: string]
  remove: []
  actionDepuisSelection: [passage: string]
  attach: [files: File[], inserer: (markdown: string) => void]
  creerDepuisExtraction: [meeting: Meeting, drafts: Esquisse[]]
  exporter: []
}>()

type Mode = 'apercu' | 'edition' | 'source'
const MODES: { key: Mode; label: string }[] = [
  { key: 'apercu', label: 'noteView.apercu' },
  { key: 'edition', label: 'noteView.edition' },
  { key: 'source', label: 'noteView.source' },
]
const settings = useReglages()
const mode = ref<Mode>(settings.value.modeNoteDefaut)

const survolDepot = ref(false)

/** Appends Markdown to the body, after a blank line. */
function inserer(markdown: string) {
  const corps = `${brouillon.value.replace(/\s*$/, '')}\n\n${markdown}\n`
  brouillon.value = corps
  emit('save', { ...props.entity, content: corps } as Entity)
}

function surDepot(e: DragEvent) {
  survolDepot.value = false
  const files = [...(e.dataTransfer?.files ?? [])]
  if (files.length) emit('attach', files, inserer)
}

function surCollage(e: ClipboardEvent) {
  const files = [...(e.clipboardData?.items ?? [])]
    .filter((i) => i.kind === 'file')
    .map((i) => i.getAsFile())
    .filter((f): f is File => f !== null)
  // Do not intercept an ordinary text paste.
  if (!files.length) return
  e.preventDefault()
  emit('attach', files, inserer)
}

/** Floating bar offered on a text selection inside the note. */
const selected = ref<{ text: string; haut: number; gauche: number } | null>(null)
const corps = ref<HTMLElement>()

function surSelection() {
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

function creerAction() {
  if (!selected.value) return
  emit('actionDepuisSelection', selected.value.text)
  selected.value = null
  window.getSelection()?.removeAllRanges()
}

const menu = ref(false)
const renommage = ref(false)
const confirmation = ref(false)
const nouveauTitre = ref('')
const nouveauDossier = ref('')

function ouvrirRenommage() {
  nouveauTitre.value = props.entity.title
  nouveauDossier.value = props.entity.id.split('/').slice(0, -1).join('/')
  renommage.value = true
  menu.value = false
}

function validerRenommage() {
  const t = nouveauTitre.value.trim()
  if (!t) return
  emit('rename', t, nouveauDossier.value.trim() || undefined)
  renommage.value = false
}
const brouillon = ref(props.entity.content)
const enregistre = ref(true)
const retroliens = ref<Entity[]>([])
const erreurRetroliens = ref<string>()

let minuteur: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.entity.id,
  async (id) => {
    brouillon.value = props.entity.content
    enregistre.value = true
    try {
      retroliens.value = await props.platform.index.retroliens(id)
      erreurRetroliens.value = undefined
    } catch (e) {
      retroliens.value = []
      erreurRetroliens.value = messageDe(e, t)
    }
  },
  { immediate: true },
)

/** Debounced save: written after a pause in typing, not on every keystroke. */
function surSaisie(content: string) {
  brouillon.value = content
  enregistre.value = false
  clearTimeout(minuteur)
  minuteur = setTimeout(() => {
    emit('save', { ...props.entity, content })
    enregistre.value = true
  }, 600)
}

/** A cell's output is written back into the note (ADR-0003), so it persists. */
function surSortie(end: number, text: string) {
  const content = insererSortie(brouillon.value, end, text)
  brouillon.value = content
  emit('save', { ...props.entity, content })
}

/**
 * The transcript goes into the body under a heading of its own, not into the
 * frontmatter: an hour of meeting has no business in metadata. A previous
 * transcript is replaced.
 */
function surTranscription(markdown: string) {
  const corps = remplacerSection(brouillon.value, 'Transcription', markdown)
  brouillon.value = corps
  emit('save', {
    ...props.entity,
    content: corps,
    transcribedAt: new Date().toISOString().slice(0, 10),
  } as Entity)
}

/** Inserts or replaces a level-2 section in the body. */
function remplacerSection(corps: string, title: string, content: string): string {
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
function basculerUneTache(ligne: number) {
  const corps = basculerTache(brouillon.value, ligne)
  if (corps === brouillon.value) return
  brouillon.value = corps
  emit('save', { ...props.entity, content: corps } as Entity)
}

/*
 * Gestes du menu : des fonctions nommées, pas des expressions dans le gabarit.
 * Une expression à plusieurs instructions n'y survit pas au formatage, et le
 * nom dit mieux ce que fait le bouton que sa mécanique.
 */
function demanderExport() {
  emit('exporter')
  menu.value = false
}

function revelerDansLeFinder() {
  void props.platform.shell.reveler(props.entity.id)
  menu.value = false
}

function demanderSuppression() {
  confirmation.value = true
  menu.value = false
}

function confirmerSuppression() {
  emit('remove')
  confirmation.value = false
}

function surExtraction(markdown: string) {
  const corps = remplacerSection(brouillon.value, 'Compte rendu', markdown)
  brouillon.value = corps
  emit('save', { ...props.entity, content: corps } as Entity)
}

/** The transcript read back from the body: that is what the engine gets. */
const transcriptionTexte = computed(() => {
  const m = brouillon.value.match(/^## Transcription\s*$([\s\S]*?)(?=^## |\s*$)/m)
  return m ? m[1].trim() : ''
})

const projetAvecDepot = computed(() =>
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
    ? analyser(brouillon.value, {
        existants: identifiants(props.entities.map((e) => e.id)),
      })
    : [],
)

const apports = computed(() =>
  apportsNote(FONCTIONNALITES, {
    entity: props.entity,
    entities: props.entities,
    mode: mode.value,
    settings: settings.value,
    platform: props.platform,
    transcription: transcriptionTexte.value,
    evenements: {
      onTranscribed: surTranscription as never,
      onExtracted: surExtraction as never,
      onCreate: ((drafts: never) =>
        emit('creerDepuisExtraction', props.entity as Meeting, drafts)) as never,
    },
  }),
)
</script>

<template>
  <article class="mx-auto w-full px-8 py-6" :style="{ maxWidth: 'var(--largeur-texte)' }">
    <header class="mb-5">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <span class="text-xs font-medium uppercase tracking-wide text-faible">
            {{ entity.type }}
          </span>
          <h1 class="mt-0.5 truncate text-2xl font-semibold">{{ entity.title }}</h1>
          <button
            class="mt-1 font-mono text-xs text-faible underline-offset-2 hover:underline"
            :title="t('noteView.ouvrirDansLApplicationPar')"
            @click="platform.shell.ouvrirChemin(entity.id)"
          >
            {{ entity.id }}
          </button>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <span class="text-xs" :class="enregistre ? 'text-faible' : 'text-alerte'">{{
            t(enregistre ? 'noteView.enregistre' : 'noteView.modificationEnCours')
          }}</span>
          <div class="relative">
            <button
              class="rounded px-2 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
              :title="t('noteView.actionsSurLaNote')"
              @click="menu = !menu"
            >
              ⋯
            </button>
            <div
              v-if="menu"
              class="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-bordure bg-surface py-1 shadow-lg"
            >
              <button
                class="block w-full px-3 py-1.5 text-left text-sm hover:bg-survol"
                @click="ouvrirRenommage"
              >
                {{ t('noteView.renommerOuDeplacer') }}
              </button>
              <button
                class="block w-full px-3 py-1.5 text-left text-sm hover:bg-survol"
                @click="demanderExport"
              >
                {{ t('export.exporter') }}
              </button>
              <button
                class="block w-full px-3 py-1.5 text-left text-sm hover:bg-survol"
                @click="revelerDansLeFinder"
              >
                {{ t('noteView.revelerDansLeFinder') }}
              </button>
              <button
                class="block w-full px-3 py-1.5 text-left text-sm text-erreur hover:bg-erreur-fond"
                @click="demanderSuppression"
              >
                {{ t('noteView.supprimer') }}
              </button>
            </div>
          </div>

          <div class="flex rounded-md border border-forte">
            <button
              v-for="m in MODES"
              :key="m.key"
              class="px-2.5 py-1 text-sm first:rounded-l-md last:rounded-r-md"
              :class="mode === m.key ? 'bg-actif' : 'hover:bg-survol'"
              @click="mode = m.key"
            >
              {{ t(m.label) }}
            </button>
          </div>
        </div>
      </div>
    </header>

    <div v-if="renommage" class="mb-5 rounded-lg border border-bordure bg-surface p-4">
      <p class="mb-2 text-sm font-medium">{{ t('noteView.renommerOuDeplacer2') }}</p>
      <label class="mb-1 block text-xs text-doux">{{ t('noteView.titre') }}</label>
      <input
        v-model="nouveauTitre"
        type="text"
        class="mb-2 w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none focus:border-focus"
        @keydown.enter="validerRenommage"
        @keydown.esc="renommage = false"
      />
      <label class="mb-1 block text-xs text-doux">{{ t('noteView.dossier') }}</label>
      <input
        v-model="nouveauDossier"
        type="text"
        class="w-full rounded-md border border-forte bg-transparent px-2 py-1.5 font-mono text-xs outline-none focus:border-focus"
        @keydown.enter="validerRenommage"
        @keydown.esc="renommage = false"
      />
      <p class="mt-1.5 text-xs text-doux">
        {{ t('noteView.siLeCheminChangeLes') }}
      </p>
      <div class="mt-3 flex gap-2">
        <button
          class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
          :disabled="!nouveauTitre.trim()"
          @click="validerRenommage"
        >
          {{ t('noteView.appliquer') }}
        </button>
        <button
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
          @click="renommage = false"
        >
          {{ t('noteView.annuler') }}
        </button>
      </div>
    </div>

    <div
      v-if="confirmation"
      class="mb-5 rounded-lg border border-erreur-bordure bg-erreur-fond p-4"
    >
      <p class="text-sm text-erreur">
        {{ t('noteView.supprimerNote', { titre: entity.title }) }}
      </p>
      <p class="mt-1 text-xs text-erreur">
        {{ t('noteView.lesLiensQuiLaVisent') }}
      </p>
      <div class="mt-3 flex gap-2">
        <button
          class="rounded-md bg-erreur-plein px-3 py-1.5 text-sm font-medium text-sur-plein hover:opacity-90"
          @click="confirmerSuppression"
        >
          {{ t('noteView.supprimer2') }}
        </button>
        <button
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
          @click="confirmation = false"
        >
          {{ t('noteView.annuler') }}
        </button>
      </div>
    </div>

    <section
      v-if="projetAvecDepot && mode === 'apercu'"
      class="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-bordure p-3"
    >
      <span class="min-w-0 flex-1 truncate font-mono text-xs text-doux">
        {{ projetAvecDepot.repo }}
      </span>
      <button
        class="shrink-0 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
        @click="platform.shell.ouvrirProjet(projetAvecDepot!.repo!, settings.editeurCode)"
      >
        {{ t('noteView.ouvrirLeDepot') }}
      </button>
      <button
        class="shrink-0 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
        @click="platform.shell.reveler(projetAvecDepot!.repo!)"
      >
        {{ t('noteView.finder') }}
      </button>
    </section>

    <Diagnostics v-if="mode === 'apercu'" :diagnostics="diagnostics" />

    <!--
      Les sections apportées par les fonctionnalités. Cette vue ne connaît
      aucune d'entre elles par son nom : elle rend le registre.
    -->
    <component :is="a.composant" v-for="a in apports" :key="a.id" v-bind="a.props" />

    <div
      v-if="selected"
      class="fixed z-40 -translate-x-1/2 -translate-y-full pb-1"
      :style="{ top: `${selected.haut}px`, left: `${selected.gauche}px` }"
    >
      <button
        class="rounded-md border border-bordure bg-surface px-2.5 py-1 text-xs shadow-lg hover:bg-survol"
        @click="creerAction"
      >
        {{ t('noteView.nouvelleAction') }}
      </button>
    </div>

    <Proprietes
      v-if="mode === 'apercu'"
      :entity="entity"
      :entities="entities"
      :tags-connus="tagsConnus"
      @update="emit('save', { ...entity, ...$event } as Entity)"
    />

    <div
      ref="corps"
      class="relative rounded-lg"
      :class="survolDepot ? 'outline-2 outline-dashed outline-lien' : ''"
      @mouseup="surSelection"
      @keyup="surSelection"
      @paste="surCollage"
      @dragover.prevent="survolDepot = true"
      @dragleave="survolDepot = false"
      @drop.prevent="surDepot"
    >
      <p
        v-if="survolDepot"
        class="pointer-events-none absolute inset-x-0 top-2 text-center text-xs text-lien"
      >
        {{ t('noteView.deposerPourJoindreAuCoffre') }}
      </p>
      <EditeurBloc
        v-if="mode === 'edition'"
        :content="brouillon"
        :note-id="entity.id"
        :base="base"
        :blocks="blocks"
        @update="surSaisie"
        @choose="emit('choose', $event)"
      />
      <Editeur
        v-else-if="mode === 'source'"
        :content="brouillon"
        :note-id="entity.id"
        @update="surSaisie"
      />
      <Apercu
        v-else-if="mode === 'apercu'"
        :content="brouillon"
        :index="platform.index"
        :runner="platform.runner"
        :variables-coffre="settings.variables"
        :variables-note="entity.variables"
        :base="base"
        @tache="basculerUneTache"
        @choose="emit('choose', $event)"
        @output="surSortie"
      />
    </div>

    <section class="mt-8 border-t border-bordure pt-4">
      <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-doux">
        {{ t('noteView.retroliens') }}
      </h2>
      <p v-if="erreurRetroliens" class="text-sm text-alerte">
        {{ erreurRetroliens }}
      </p>
      <p v-else-if="!retroliens.length" class="text-sm text-doux">
        {{ t('noteView.aucuneNoteNePointeVers') }}
      </p>
      <ul v-else class="space-y-1">
        <li v-for="r in retroliens" :key="r.id">
          <button
            class="text-sm text-lien underline underline-offset-2"
            @click="emit('choose', r.id)"
          >
            {{ r.title }}
          </button>
        </li>
      </ul>
    </section>
  </article>
</template>
