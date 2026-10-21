<script setup lang="ts">
import { computed } from 'vue'
import { decouperRendu } from '../domain/render'
import type { IndexPort, RunnerPort } from '../ports'
import BlocHub from '../features/hub/ui/HubBlock.vue'
import BlocMermaid from '../features/diagrams/ui/MermaidBlock.vue'
import CelluleCode from '../features/cells/ui/CodeCell.vue'
import { useReglages } from './settings-context'

const props = defineProps<{
  content: string
  index: IndexPort
  runner: RunnerPort
  base?: string
}>()
const emit = defineEmits<{
  choose: [cible: string]
  output: [end: number, text: string]
}>()

const settings = useReglages()
const segments = computed(() => decouperRendu(props.content, props.base))

/** A disabled feature renders the block as it stands, rather than hiding it. */
const raw = (text: string) => text

/** Wikilinks are rendered as HTML: clicks are caught by delegation. */
function surClic(e: MouseEvent) {
  const cible = (e.target as HTMLElement).closest<HTMLElement>('[data-lien]')
  if (!cible) return
  e.preventDefault()
  emit('choose', cible.dataset.lien!)
}
</script>

<template>
  <div @click="surClic">
    <template v-for="(s, i) in segments" :key="i">
      <!-- eslint-disable-next-line vue/no-v-html -- markdown-it, html désactivé -->
      <div v-if="s.genre === 'markdown'" class="prose-note" v-html="s.html" />
      <pre
        v-else-if="s.genre === 'hub' && !settings.blocsHub"
        class="my-4 overflow-x-auto rounded-lg bg-survol p-3 font-mono text-xs"
      >{{ raw(JSON.stringify(s.block.critere, null, 2)) }}</pre>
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
        @output="(end, text) => emit('output', end, text)"
      />
      <div
        v-else
        class="my-4 rounded-lg border border-alerte-bordure bg-alerte-fond p-3"
      >
        <p class="text-sm font-medium text-alerte">
          Bloc hub invalide — {{ s.message }}
        </p>
        <pre class="mt-2 overflow-x-auto font-mono text-xs text-alerte">{{ s.source }}</pre>
      </div>
    </template>
  </div>
</template>
