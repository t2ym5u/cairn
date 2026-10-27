<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  splitSections,
  foldable,
  visibleSections,
  headingOf,
  type NoteSection,
} from '../domain/outline'
import { splitRender } from '../domain/render'
import type { IndexPort, RunnerPort } from '../ports'
import BlocHub from '../features/hub/ui/HubBlock.vue'
import BlocMermaid from '../features/diagrams/ui/MermaidBlock.vue'
import CelluleCode from '../features/cells/ui/CodeCell.vue'
import { intentionDuClic } from '../domain/preview-click'
import { useT } from './i18n-context'
import { useReglages } from './settings-context'

const props = defineProps<{
  content: string
  index: IndexPort
  runner: RunnerPort
  base?: string
  /** Values handed to the code cells, as `vars`. */
  variablesCoffre?: Record<string, unknown>
  variablesNote?: Record<string, unknown>
}>()
const emit = defineEmits<{
  choose: [cible: string]
  output: [end: number, text: string]
  /** A checkbox was clicked, at this **absolute** line in the note. */
  tache: [ligne: number]
}>()

const settings = useReglages()
const t = useT()

/**
 * The note, cut into foldable sections.
 *
 * Folding is done on the source rather than the rendered HTML, so a `hub`
 * fence or a code cell sitting between two headings lands in the right
 * section. Each section renders its own body, shifted back to its absolute
 * offset — a code cell writes its output at an absolute position.
 */
const sections = computed(() => splitSections(props.content))

const plies = ref(new Set<string>())

const visibles = computed(() => visibleSections(sections.value, plies.value))

const rendus = computed(() =>
  sections.value.map((s) => ({
    section: s,
    titre: s.header ? splitRender(s.header, props.base) : [],
    segments: splitRender(s.corps, props.base),
  })),
)

function basculer(id: string) {
  const s = new Set(plies.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  plies.value = s
}

const toutPlie = computed(
  () =>
    foldable(sections.value).length > 0 &&
    foldable(sections.value).every((s) => plies.value.has(s.id)),
)

/** One control for the whole note: unfolding one by one is tedious. */
function toutBasculer() {
  plies.value = toutPlie.value
    ? new Set()
    : new Set(foldable(sections.value).map((s) => s.id))
}

const libelle = (s: NoteSection) => headingOf(s)

/** A disabled feature renders the block as it stands, rather than hiding it. */
const raw = (text: string) => text

/** Absolute line of a checkbox: its own, plus the offset of the section it sits in. */
function ligneAbsolue(case_: HTMLElement): number {
  const section = case_.closest<HTMLElement>('[data-ligne-section]')
  return Number(section?.dataset.ligneSection ?? 0) + Number(case_.dataset.ligne)
}

/**
 * Wikilinks and checkboxes are rendered as HTML: clicks are caught by
 * delegation, which is also what lets a section carry its own line offset.
 *
 * A click anywhere on a task's line ticks it — the box alone is a very small
 * target. `intentionDuClic` holds the ordering that keeps that from stealing
 * clicks aimed at the box or at a link inside the task's text.
 */
function surClic(e: MouseEvent) {
  const html = e.target as HTMLElement

  const case_ = html.closest<HTMLInputElement>('input.tache[data-ligne]')
  const lien = html.closest<HTMLElement>('[data-lien]')
  const item = html.closest<HTMLElement>('li.tache-item')
  // La case de cet élément, et pas celle d'une sous-tâche : `closest` a déjà
  // rendu le `li` le plus intérieur.
  const sienne = item?.querySelector<HTMLInputElement>('input.tache[data-ligne]')

  switch (
    intentionDuClic({
      surCase: !!case_,
      surLien: !!lien,
      dansTache: !!sienne,
      selection: !!window.getSelection()?.toString(),
    })
  ) {
    case 'case':
      // The source is the truth: the box is redrawn from the saved note, never
      // from the click. A rejected toggle must not leave a ticked box behind.
      e.preventDefault()
      emit('tache', ligneAbsolue(case_!))
      return
    case 'lien':
      e.preventDefault()
      emit('choose', lien!.dataset.lien!)
      return
    case 'tache':
      e.preventDefault()
      emit('tache', ligneAbsolue(sienne!))
      return
    default:
      return
  }
}
</script>

<template>
  <div @click="surClic">
    <div v-if="foldable(sections).length" class="mb-2 flex justify-end">
      <button
        class="rounded px-1.5 py-0.5 text-xs text-faible hover:bg-survol hover:text-doux"
        @click="toutBasculer"
      >
        {{ t(toutPlie ? 'preview.toutDeplier' : 'preview.toutReplier') }}
      </button>
    </div>

    <template v-for="(r, k) in rendus" :key="r.section.id">
      <div v-if="visibles[k]" :data-ligne-section="r.section.ligneDebut">
        <!-- Le titre, cliquable sur toute sa largeur. -->
        <div v-if="r.section.level" class="group flex items-baseline gap-1">
          <button
            class="shrink-0 rounded px-0.5 text-xs text-faible opacity-0 transition-opacity hover:bg-survol group-hover:opacity-100"
            :class="plies.has(r.section.id) ? 'opacity-100' : ''"
            :title="t(plies.has(r.section.id) ? 'preview.deplier' : 'preview.replier')"
            :aria-expanded="!plies.has(r.section.id)"
            @click="basculer(r.section.id)"
          >
            {{ plies.has(r.section.id) ? '▸' : '▾' }}
          </button>
          <!-- v-html : markdown-it, `html: false` -->
          <div
            class="prose-note min-w-0 flex-1 cursor-pointer"
            :title="libelle(r.section)"
            @click="basculer(r.section.id)"
            v-html="r.titre[0]?.genre === 'markdown' ? r.titre[0].html : ''"
          />
        </div>

        <template v-if="!plies.has(r.section.id)">
          <template v-for="(s, i) in r.segments" :key="i">
            <!-- v-html : markdown-it, html désactivé -->
            <div v-if="s.genre === 'markdown'" class="prose-note" v-html="s.html" />
            <pre
              v-else-if="s.genre === 'hub' && !settings.blocsHub"
              class="my-4 overflow-x-auto rounded-lg bg-survol p-3 font-mono text-xs"
              >{{ raw(JSON.stringify(s.block.criterion, null, 2)) }}</pre>
            <BlocHub
              v-else-if="s.genre === 'hub'"
              :block="s.block"
              :index="index"
              @choose="emit('choose', $event)"
            />
            <BlocMermaid
              v-else-if="s.genre === 'mermaid' && settings.diagrammes"
              :source="s.source"
            />
            <pre
              v-else-if="s.genre === 'mermaid'"
              class="my-4 overflow-x-auto rounded-lg bg-survol p-3 font-mono text-xs"
              >{{ s.source.trim() }}</pre>
            <pre
              v-else-if="s.genre === 'cellule' && !settings.cells"
              class="my-4 overflow-x-auto rounded-lg bg-survol p-3 font-mono text-xs"
              >{{ s.cell.code.trim() }}</pre>
            <CelluleCode
              v-else-if="s.genre === 'cellule'"
              :cell="s.cell"
              :runner="runner"
              :index="index"
              :variables-coffre="variablesCoffre"
              :variables-note="variablesNote"
              @output="(end, text) => emit('output', end + r.section.decalage, text)"
            />
            <div
              v-else
              class="my-4 rounded-lg border border-alerte-bordure bg-alerte-fond p-3"
            >
              <p class="text-sm font-medium text-alerte">
                {{ t('preview.blocHubInvalide') }} {{ s.message }}
              </p>
              <pre class="mt-2 overflow-x-auto font-mono text-xs text-alerte">{{
                s.source
              }}</pre>
            </div>
          </template>
        </template>
      </div>
    </template>
  </div>
</template>
