<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useT } from '../../ui-api'
import { themeVariables } from '../domain/theme'

const t = useT()

const props = defineProps<{ source: string }>()

const svg = ref('')
const error = ref<string>()
const busy = ref(true)

/** Identifier counter: Mermaid demands a unique one per render. */
let next = 0

/** Reads the theme tokens off the document. The only impure part of the colour path. */
const colours = () => {
  const computed = getComputedStyle(document.documentElement)
  return themeVariables((token) => computed.getPropertyValue(token))
}

/**
 * Redraws only when the colours actually differ.
 *
 * The settings write to the root's `style` for everything — the text-size
 * slider included — so the observer fires far more often than the palette
 * changes. Comparing the resolved colours turns a drag into no work at all.
 */
let lastColours = ''

async function render(source: string) {
  busy.value = true
  error.value = undefined
  try {
    const { default: mermaid } = await import('mermaid')
    const variables = colours()
    lastColours = JSON.stringify(variables)
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      themeVariables: variables,
      // The font is not set here: Mermaid 13 ignores `fontFamily` in the
      // configuration. See `--mermaid-fontFamily` in the template.
    })
    const { svg: rendered } = await mermaid.render(`mermaid-${next++}`, source.trim())
    svg.value = rendered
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
let observer: MutationObserver | undefined
let systemDark: MediaQueryList | undefined

function ifColoursChanged() {
  if (JSON.stringify(colours()) !== lastColours) void render(props.source)
}

onMounted(() => {
  observer = new MutationObserver(ifColoursChanged)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style', 'data-theme', 'class'],
  })
  /*
   * In system mode no attribute changes at all when the operating system
   * switches to dark: only the media query does. Without this, a diagram would
   * stay in the old palette until something else redrew it.
   */
  systemDark = window.matchMedia('(prefers-color-scheme: dark)')
  systemDark.addEventListener('change', ifColoursChanged)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  systemDark?.removeEventListener('change', ifColoursChanged)
})
</script>

<template>
  <figure class="my-4 overflow-x-auto rounded-lg border border-bordure bg-surface p-4">
    <p v-if="busy" class="text-sm text-doux">{{ t('diagrams.rendering') }}</p>

    <!--
      Mermaid 13 draws its text in `var(--mermaid-fontFamily, Arimo…)` and no
      longer reads a font from its configuration: the variable is the way in.
    -->
    <!-- v-html : SVG produit par mermaid, en `securityLevel: 'strict'` -->
    <div
      v-else-if="svg"
      class="mermaid-rendu flex justify-center"
      style="--mermaid-fontFamily: var(--police-notes);"
      v-html="svg"
    />

    <div v-else>
      <p class="text-sm text-alerte">Diagramme invalide — {{ error }}</p>
      <pre class="mt-2 overflow-x-auto font-mono text-xs text-doux">{{
        source.trim()
      }}</pre>
    </div>
  </figure>
</template>
