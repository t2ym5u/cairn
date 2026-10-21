<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ source: string }>()

const svg = ref('')
const erreur = ref<string>()
const occupe = ref(true)

/** Compteur d'identifiants : Mermaid en exige un unique par rendu. */
let suivant = 0

/**
 * Les couleurs sont passées en `var(--th-…)`.
 *
 * Mermaid les écrit telles quelles dans le SVG, où elles se résolvent contre
 * la racine du document : le diagramme **suit donc le thème en direct**, sans
 * qu'on ait à le redessiner au changement de palette.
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

async function rendre(source: string) {
  occupe.value = true
  erreur.value = undefined
  try {
    const { default: mermaid } = await import('mermaid')
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      themeVariables: VARIABLES,
      fontFamily: 'var(--police-notes)',
    })
    const { svg: rendu } = await mermaid.render(`mermaid-${suivant++}`, source.trim())
    svg.value = rendu
  } catch (e) {
    // Un diagramme mal écrit doit afficher son erreur, pas disparaître.
    svg.value = ''
    erreur.value = e instanceof Error ? e.message : String(e)
  } finally {
    occupe.value = false
  }
}

watch(() => props.source, rendre, { immediate: true })
</script>

<template>
  <figure class="my-4 overflow-x-auto rounded-lg border border-bordure bg-surface p-4">
    <p v-if="occupe" class="text-sm text-doux">Rendu du diagramme…</p>

    <div
      v-else-if="svg"
      class="mermaid-rendu flex justify-center"
      v-html="svg"
    />

    <div v-else>
      <p class="text-sm text-alerte">Diagramme invalide — {{ erreur }}</p>
      <pre class="mt-2 overflow-x-auto font-mono text-xs text-doux">{{ source.trim() }}</pre>
    </div>
  </figure>
</template>
