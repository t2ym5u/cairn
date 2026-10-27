<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useT } from '../../../ui/i18n-context'
import { themeVariables } from '../domain/theme'

const t = useT()

const props = defineProps<{ source: string }>()

const svg = ref('')
const error = ref<string>()
const busy = ref(true)

/** Identifier counter: Mermaid demands a unique one per render. */
let next = 0

/** Reads the theme tokens off the document. The only impure part of the colour path. */
const couleurs = () => {
  const calculee = getComputedStyle(document.documentElement)
  return themeVariables((token) => calculee.getPropertyValue(token))
}

/**
 * Redraws only when the colours actually differ.
 *
 * The settings write to the root's `style` for everything — the text-size
 * slider included — so the observer fires far more often than the palette
 * changes. Comparing the resolved colours turns a drag into no work at all.
 */
let dernieres = ''

async function render(source: string) {
  busy.value = true
  error.value = undefined
  try {
    const { default: mermaid } = await import('mermaid')
    const variables = couleurs()
    dernieres = JSON.stringify(variables)
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      themeVariables: variables,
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

/*
 * The settings write the palette onto the root element's `style`, and the
 * light/dark choice onto its `data-theme`. Watching both is what keeps a
 * diagram in step with a theme it can no longer follow on its own.
 */
let observateur: MutationObserver | undefined
let systeme: MediaQueryList | undefined

function siLesCouleursOntChange() {
  if (JSON.stringify(couleurs()) !== dernieres) void render(props.source)
}

onMounted(() => {
  observateur = new MutationObserver(siLesCouleursOntChange)
  observateur.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style', 'data-theme', 'class'],
  })
  /*
   * In system mode no attribute changes at all when the operating system
   * switches to dark: only the media query does. Without this, a diagram would
   * stay in the old palette until something else redrew it.
   */
  systeme = window.matchMedia('(prefers-color-scheme: dark)')
  systeme.addEventListener('change', siLesCouleursOntChange)
})

onBeforeUnmount(() => {
  observateur?.disconnect()
  systeme?.removeEventListener('change', siLesCouleursOntChange)
})
</script>

<template>
  <figure class="my-4 overflow-x-auto rounded-lg border border-bordure bg-surface p-4">
    <p v-if="busy" class="text-sm text-doux">{{ t('diagrams.renduDuDiagramme') }}</p>

    <!-- v-html : SVG produit par mermaid, en `securityLevel: 'strict'` -->
    <div v-else-if="svg" class="mermaid-rendu flex justify-center" v-html="svg" />

    <div v-else>
      <p class="text-sm text-alerte">Diagramme invalide — {{ error }}</p>
      <pre class="mt-2 overflow-x-auto font-mono text-xs text-doux">{{
        source.trim()
      }}</pre>
    </div>
  </figure>
</template>
