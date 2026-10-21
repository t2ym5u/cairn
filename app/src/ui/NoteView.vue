<script setup lang="ts">
import { computed, defineAsyncComponent, h, ref, watch } from 'vue'
import { isProject, isMeeting, type Entity, type Project, type Meeting } from '../domain/types'
import type { Esquisse } from '../domain/extraction-entities'
import { insererSortie } from '../domain/render'
import type {
  ExtractorPort,
  IndexPort,
  RunnerPort,
  ShellPort,
  TranscriberPort,
} from '../ports'
import Apercu from './Preview.vue'
import Extraction from './Extraction.vue'
import Proprietes from './Properties.vue'
import Transcription from './Transcription.vue'
import { useReglages } from './settings-context'

// Ni Milkdown ni CodeMirror ne servent au démarrage : chargés à la demande.
// `errorComponent` évite qu'un échec de chargement laisse une zone vide.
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
  entite: Entity
  entites: Entity[]
  tagsConnus: string[]
  index: IndexPort
  shell: ShellPort
  runner: RunnerPort
  transcriber: TranscriberPort
  extractor: ExtractorPort
  blocs: { id: string; nom: string; content: string }[]
  /** URL de base du coffre, pour résoudre les images relatives. */
  base?: string
}>()
const emit = defineEmits<{
  choisir: [cible: string]
  enregistrer: [entite: Entity]
  renommer: [title: string, dossier?: string]
  supprimer: []
  actionDepuisSelection: [passage: string]
  joindre: [fichiers: File[], inserer: (markdown: string) => void]
  creerDepuisExtraction: [meeting: Meeting, esquisses: Esquisse[]]
}>()

type Mode = 'apercu' | 'edition' | 'source'
const MODES: { cle: Mode; libelle: string }[] = [
  { cle: 'apercu', libelle: 'Aperçu' },
  { cle: 'edition', libelle: 'Édition' },
  { cle: 'source', libelle: 'Source' },
]
const reglages = useReglages()
const mode = ref<Mode>(reglages.value.modeNoteDefaut)

const survolDepot = ref(false)

/** Insère du Markdown à la fin du corps, après une ligne vide. */
function inserer(markdown: string) {
  const corps = `${brouillon.value.replace(/\s*$/, '')}\n\n${markdown}\n`
  brouillon.value = corps
  emit('enregistrer', { ...props.entite, content: corps } as Entity)
}

function surDepot(e: DragEvent) {
  survolDepot.value = false
  const fichiers = [...(e.dataTransfer?.files ?? [])]
  if (fichiers.length) emit('joindre', fichiers, inserer)
}

function surCollage(e: ClipboardEvent) {
  const fichiers = [...(e.clipboardData?.items ?? [])]
    .filter((i) => i.kind === 'file')
    .map((i) => i.getAsFile())
    .filter((f): f is File => f !== null)
  // Ne pas intercepter un collage de texte ordinaire.
  if (!fichiers.length) return
  e.preventDefault()
  emit('joindre', fichiers, inserer)
}

/** Barre flottante proposée sur une sélection de texte dans la note. */
const selection = ref<{ texte: string; haut: number; gauche: number } | null>(null)
const corps = ref<HTMLElement>()

function surSelection() {
  const sel = window.getSelection()
  const texte = sel?.toString().trim() ?? ''
  // Pas de barre sur un simple clic, ni sur une sélection hors du corps.
  if (!sel || !texte || sel.rangeCount === 0) {
    selection.value = null
    return
  }
  const rect = sel.getRangeAt(0).getBoundingClientRect()
  if (!corps.value?.contains(sel.anchorNode)) {
    selection.value = null
    return
  }
  selection.value = { texte, haut: rect.top, gauche: rect.left + rect.width / 2 }
}

function creerAction() {
  if (!selection.value) return
  emit('actionDepuisSelection', selection.value.texte)
  selection.value = null
  window.getSelection()?.removeAllRanges()
}

const menu = ref(false)
const renommage = ref(false)
const confirmation = ref(false)
const nouveauTitre = ref('')
const nouveauDossier = ref('')

function ouvrirRenommage() {
  nouveauTitre.value = props.entite.title
  nouveauDossier.value = props.entite.id.split('/').slice(0, -1).join('/')
  renommage.value = true
  menu.value = false
}

function validerRenommage() {
  const t = nouveauTitre.value.trim()
  if (!t) return
  emit('renommer', t, nouveauDossier.value.trim() || undefined)
  renommage.value = false
}
const brouillon = ref(props.entite.content)
const enregistre = ref(true)
const retroliens = ref<Entity[]>([])
const erreurRetroliens = ref<string>()

let minuteur: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.entite.id,
  async (id) => {
    brouillon.value = props.entite.content
    enregistre.value = true
    try {
      retroliens.value = await props.index.retroliens(id)
      erreurRetroliens.value = undefined
    } catch (e) {
      retroliens.value = []
      erreurRetroliens.value = e instanceof Error ? e.message : String(e)
    }
  },
  { immediate: true },
)

/** Enregistrement différé : on écrit après une pause de frappe, pas à chaque touche. */
function surSaisie(content: string) {
  brouillon.value = content
  enregistre.value = false
  clearTimeout(minuteur)
  minuteur = setTimeout(() => {
    emit('enregistrer', { ...props.entite, content })
    enregistre.value = true
  }, 600)
}

/** La sortie d'une cellule est réécrite dans la note (ADR-0003), donc persistée. */
function surSortie(fin: number, texte: string) {
  const content = insererSortie(brouillon.value, fin, texte)
  brouillon.value = content
  emit('enregistrer', { ...props.entite, content })
}

/**
 * La transcription est ajoutée au corps sous un titre dédié, pas au frontmatter :
 * le texte d'une réunion d'une heure n'a rien à faire dans des métadonnées.
 * Une transcription précédente est remplacée.
 */
function surTranscription(markdown: string) {
  const corps = remplacerSection(brouillon.value, 'Transcription', markdown)
  brouillon.value = corps
  emit('enregistrer', {
    ...props.entite,
    content: corps,
    transcribedAt: new Date().toISOString().slice(0, 10),
  } as Entity)
}

/** Insère ou remplace une section de niveau 2 dans le corps. */
function remplacerSection(corps: string, title: string, content: string): string {
  const bloc = `## ${title}\n\n${content}\n`
  const motif = new RegExp(`^## ${title}\\s*$[\\s\\S]*?(?=^## |\\s*$)`, 'm')
  return motif.test(corps)
    ? corps.replace(motif, bloc)
    : `${corps.replace(/\s*$/, '')}\n\n${bloc}`
}

function surExtraction(markdown: string) {
  const corps = remplacerSection(brouillon.value, 'Compte rendu', markdown)
  brouillon.value = corps
  emit('enregistrer', { ...props.entite, content: corps } as Entity)
}

/** Le texte transcrit, lu dans le corps : c'est lui qu'on donne au moteur. */
const transcriptionTexte = computed(() => {
  const m = brouillon.value.match(/^## Transcription\s*$([\s\S]*?)(?=^## |\s*$)/m)
  return m ? m[1].trim() : ''
})

const projetAvecDepot = computed(() =>
  isProject(props.entite) && props.entite.repo ? (props.entite as Project) : undefined,
)

const reunionAvecAudio = computed(() =>
  isMeeting(props.entite) && props.entite.audio ? (props.entite as Meeting) : undefined,
)

</script>

<template>
  <article class="mx-auto w-full px-8 py-6" :style="{ maxWidth: 'var(--largeur-texte)' }">
    <header class="mb-5">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <span class="text-xs font-medium uppercase tracking-wide text-faible">
            {{ entite.type }}
          </span>
          <h1 class="mt-0.5 truncate text-2xl font-semibold">{{ entite.title }}</h1>
          <button
            class="mt-1 font-mono text-xs text-faible underline-offset-2 hover:underline"
            title="Ouvrir dans l'application par défaut"
            @click="shell.ouvrirChemin(entite.id)"
          >{{ entite.id }}</button>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <span
            class="text-xs"
            :class="enregistre ? 'text-faible' : 'text-alerte'"
          >{{ enregistre ? 'enregistré' : 'modification en cours…' }}</span>
          <div class="relative">
            <button
              class="rounded px-2 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
              title="Actions sur la note"
              @click="menu = !menu"
            >⋯</button>
            <div
              v-if="menu"
              class="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-bordure bg-surface py-1 shadow-lg"
            >
              <button
                class="block w-full px-3 py-1.5 text-left text-sm hover:bg-survol"
                @click="ouvrirRenommage"
              >Renommer ou déplacer…</button>
              <button
                class="block w-full px-3 py-1.5 text-left text-sm hover:bg-survol"
                @click="shell.reveler(entite.id); menu = false"
              >Révéler dans le Finder</button>
              <button
                class="block w-full px-3 py-1.5 text-left text-sm text-erreur hover:bg-erreur-fond"
                @click="confirmation = true; menu = false"
              >Supprimer…</button>
            </div>
          </div>

          <div class="flex rounded-md border border-forte">
            <button
              v-for="m in MODES"
              :key="m.cle"
              class="px-2.5 py-1 text-sm first:rounded-l-md last:rounded-r-md"
              :class="
 mode === m.cle
 ? 'bg-actif'
                  : 'hover:bg-survol'
              "
              @click="mode = m.cle"
            >{{ m.libelle }}</button>
          </div>
        </div>
      </div>
    </header>

    <div
      v-if="renommage"
      class="mb-5 rounded-lg border border-bordure bg-surface p-4"
    >
      <p class="mb-2 text-sm font-medium">Renommer ou déplacer</p>
      <label class="mb-1 block text-xs text-doux">Titre</label>
      <input
        v-model="nouveauTitre"
        type="text"
        class="mb-2 w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none focus:border-focus"
        @keydown.enter="validerRenommage"
        @keydown.esc="renommage = false"
      />
      <label class="mb-1 block text-xs text-doux">Dossier</label>
      <input
        v-model="nouveauDossier"
        type="text"
        class="w-full rounded-md border border-forte bg-transparent px-2 py-1.5 font-mono text-xs outline-none focus:border-focus"
        @keydown.enter="validerRenommage"
        @keydown.esc="renommage = false"
      />
      <p class="mt-1.5 text-xs text-doux">
        Si le chemin change, les liens qui visent cette note sont réécrits.
      </p>
      <div class="mt-3 flex gap-2">
        <button
          class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
          :disabled="!nouveauTitre.trim()"
          @click="validerRenommage"
        >Appliquer</button>
        <button
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
          @click="renommage = false"
        >Annuler</button>
      </div>
    </div>

    <div
      v-if="confirmation"
      class="mb-5 rounded-lg border border-erreur-bordure bg-erreur-fond p-4"
    >
      <p class="text-sm text-erreur">
        Supprimer « {{ entite.title }} » ? Le fichier est retiré du coffre.
      </p>
      <p class="mt-1 text-xs text-erreur">
        Les liens qui la visent ne seront pas réécrits et pointeront dans le vide.
      </p>
      <div class="mt-3 flex gap-2">
        <button
          class="rounded-md bg-erreur-plein px-3 py-1.5 text-sm font-medium text-sur-plein hover:opacity-90"
          @click="emit('supprimer'); confirmation = false"
        >Supprimer</button>
        <button
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
          @click="confirmation = false"
        >Annuler</button>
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
        @click="shell.ouvrirProjet(projetAvecDepot!.repo!, reglages.editeurCode)"
      >Ouvrir le dépôt</button>
      <button
        class="shrink-0 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
        @click="shell.reveler(projetAvecDepot!.repo!)"
      >Finder</button>
    </section>

    <Transcription
      v-if="reglages.transcription && reunionAvecAudio && mode === 'apercu'"
      :meeting="reunionAvecAudio"
      :transcriber="transcriber"
      :shell="shell"
      @transcribed="surTranscription"
    />

    <Extraction
      v-if="reglages.extraction && transcriptionTexte && reunionAvecAudio && mode === 'apercu'"
      :extractor="extractor"
      :transcription="transcriptionTexte"
      :meeting="reunionAvecAudio"
      :entites="entites"
      @extrait="surExtraction"
      @creer="emit('creerDepuisExtraction', reunionAvecAudio!, $event)"
    />

    <div
      v-if="selection"
      class="fixed z-40 -translate-x-1/2 -translate-y-full pb-1"
      :style="{ top: `${selection.haut}px`, left: `${selection.gauche}px` }"
    >
      <button
        class="rounded-md border border-bordure bg-surface px-2.5 py-1 text-xs shadow-lg hover:bg-survol"
        @click="creerAction"
      >→ Nouvelle action</button>
    </div>

    <Proprietes
      v-if="mode === 'apercu'"
      :entite="entite"
      :entites="entites"
      :tags-connus="tagsConnus"
      @maj="emit('enregistrer', { ...entite, ...$event } as Entity)"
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
      >Déposer pour joindre au coffre</p>
    <EditeurBloc
      v-if="mode === 'edition'"
      :content="brouillon"
      :cle="entite.id"
      :blocs="blocs"
      @maj="surSaisie"
      @choisir="emit('choisir', $event)"
    />
    <Editeur
      v-else-if="mode === 'source'"
      :content="brouillon"
      :cle="entite.id"
      @maj="surSaisie"
    />
    <Apercu
      v-else-if="mode === 'apercu'"
      :content="brouillon"
      :index="index"
      :runner="runner"
      :base="base"
      @choisir="emit('choisir', $event)"
      @sortie="surSortie"
    />

    </div>

    <section class="mt-8 border-t border-bordure pt-4">
      <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-doux">
        Rétroliens
      </h2>
      <p v-if="erreurRetroliens" class="text-sm text-alerte">
        {{ erreurRetroliens }}
      </p>
      <p v-else-if="!retroliens.length" class="text-sm text-doux">
        Aucune note ne pointe vers celle-ci.
      </p>
      <ul v-else class="space-y-1">
        <li v-for="r in retroliens" :key="r.id">
          <button
            class="text-sm text-lien underline underline-offset-2"
            @click="emit('choisir', r.id)"
          >{{ r.title }}</button>
        </li>
      </ul>
    </section>
  </article>
</template>
