<script setup lang="ts">
import { ref, watch } from 'vue'
import { useT } from '../../../ui/i18n-context'

const t = useT()

const props = defineProps<{ source: string }>()

const svg = ref('')
const error = ref<string>()
const busy = ref(true)

/** Identifier counter: Mermaid demands a unique one per render. */
let next = 0

/**
 * Colours are passed through as `var(--th-…)`.
 *
 * Mermaid writes them as they stand into the SVG, where they resolve against
 * the document root: the diagram **therefore follows the theme live**, with no
 * need to redraw it when the palette changes.
 */
const VARIABLES = {
  background: 'var(--th-surface)',
  primaryColor: 'var(--th-survol)',
  primaryTextColor: 'var(--th-texte)',
  primaryBorderColor: 'var(--th-forte)',
  secondaryColor: 'var(--th-actif)',
  tertiaryColor: 'var(--th-fond)',
  lineColor: 'var(--th-doux)',
  textColor: 'var(--th-texte)',
  mainBkg: 'var(--th-survol)',
  nodeBorder: 'var(--th-forte)',
  clusterBkg: 'var(--th-fond)',
  clusterBorder: 'var(--th-bordure)',
  titleColor: 'var(--th-texte)',
  edgeLabelBackground: 'var(--th-surface)',
}

async function render(source: string) {
  busy.value = true
  error.value = undefined
  try {
    const { default: mermaid } = await import('mermaid')
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      themeVariables: VARIABLES,
      fontFamily: 'var(--police-notes)',
    })
    const { svg: rendu } = await mermaid.render(`mermaid-${next++}`, source.trim())
    svg.value = rendu
  } catch (e) {
    // A malformed diagram must show its error, not vanish.
    svg.value = ''
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

watch(() => props.source, render, { immediate: true })
</script>

<template>
  <figure class="my-4 overflow-x-auto rounded-lg border border-bordure bg-surface p-4">
    <p v-if="busy" class="text-sm text-doux">{{ t('diagrams.renduDuDiagramme') }}</p>

    <!-- eslint-disable vue/no-v-html -- SVG produit par mermaid, en `securityLevel: 'strict'` -->
    <div v-else-if="svg" class="mermaid-rendu flex justify-center" v-html="svg" />
    <!-- eslint-enable vue/no-v-html -->

    <div v-else>
      <p class="text-sm text-alerte">Diagramme invalide — {{ error }}</p>
      <pre class="mt-2 overflow-x-auto font-mono text-xs text-doux">{{
        source.trim()
      }}</pre>
    </div>
  </figure>
</template>
