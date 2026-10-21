<script setup lang="ts">
import { computed } from 'vue'
import { decouperRendu } from '../domain/rendu'
import type { IndexPort, RunnerPort } from '../ports'
import BlocHub from './BlocHub.vue'
import BlocMermaid from './BlocMermaid.vue'
import CelluleCode from './CelluleCode.vue'
import { useReglages } from './reglages-contexte'

const props = defineProps<{
  content: string
  index: IndexPort
  runner: RunnerPort
  base?: string
}>()
const emit = defineEmits<{
  choisir: [cible: string]
  sortie: [fin: number, texte: string]
}>()

const reglages = useReglages()
const segments = computed(() => decouperRendu(props.content, props.base))

/** Une fonctionnalité coupée rend le bloc tel quel, sans le masquer. */
const brut = (texte: string) => texte

/** Les wikilinks sont rendus en HTML : on intercepte le clic par délégation. */
function surClic(e: MouseEvent) {
  const cible = (e.target as HTMLElement).closest<HTMLElement>('[data-lien]')
  if (!cible) return
  e.preventDefault()
  emit('choisir', cible.dataset.lien!)
}
</script>

<template>
  <div @click="surClic">
    <template v-for="(s, i) in segments" :key="i">
      <!-- eslint-disable-next-line vue/no-v-html -- markdown-it, html désactivé -->
      <div v-if="s.genre === 'markdown'" class="prose-note" v-html="s.html" />
      <pre
        v-else-if="s.genre === 'hub' && !reglages.blocsHub"
        class="my-4 overflow-x-auto rounded-lg bg-survol p-3 font-mono text-xs"
      >{{ brut(JSON.stringify(s.bloc.critere, null, 2)) }}</pre>
      <BlocHub
        v-else-if="s.genre === 'hub'"
        :bloc="s.bloc"
        :index="index"
        @choisir="emit('choisir', $event)"
      />
      <BlocMermaid
        v-else-if="s.genre === 'mermaid' && reglages.diagrammes"
        :source="s.source"
      />
      <pre
        v-else-if="s.genre === 'mermaid'"
        class="my-4 overflow-x-auto rounded-lg bg-survol p-3 font-mono text-xs"
      >{{ s.source.trim() }}</pre>
      <pre
        v-else-if="s.genre === 'cellule' && !reglages.cellules"
        class="my-4 overflow-x-auto rounded-lg bg-survol p-3 font-mono text-xs"
      >{{ s.cellule.code.trim() }}</pre>
      <CelluleCode
        v-else-if="s.genre === 'cellule'"
        :cellule="s.cellule"
        :runner="runner"
        :index="index"
        @sortie="(fin, texte) => emit('sortie', fin, texte)"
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
