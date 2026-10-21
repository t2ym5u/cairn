<script setup lang="ts">
import { ref } from 'vue'
import { estAgrege } from '../domain/hub'
import type { Cellule } from '../domain/render'
import type { IndexPort, RunnerPort, Sortie } from '../ports'

const props = defineProps<{ cellule: Cellule; runner: RunnerPort; index: IndexPort }>()
const emit = defineEmits<{ sortie: [fin: number, texte: string] }>()

const resultat = ref<Sortie>()
const erreur = ref<string>()
const occupe = ref(false)

/**
 * Exécute les requêtes déclarées en tête, puis injecte leurs résultats comme
 * constante `hub` en préambule du code (ADR-0006). La cellule elle-même ne
 * touche ni au disque ni au réseau.
 */
async function executer() {
  occupe.value = true
  erreur.value = undefined
  resultat.value = undefined
  try {
    const donnees: Record<string, unknown> = {}
    for (const [nom, critere] of Object.entries(props.cellule.requetes)) {
      donnees[nom] = estAgrege(critere)
        ? await props.index.agreger(critere)
        : (await props.index.chercher(critere)).map((r) => r.entite)
    }

    const preambule = Object.keys(donnees).length
      ? `const hub = ${JSON.stringify(donnees)} as Record<string, any>;\n`
      : ''
    const r = await props.runner.executer(
      preambule + props.cellule.code,
      props.cellule.langage,
    )
    resultat.value = r

    const texte = [r.stdout, r.stderr].filter((x) => x.trim()).join('\n').trim()
    if (texte) emit('sortie', props.cellule.fin, texte)
  } catch (e) {
    erreur.value = e instanceof Error ? e.message : String(e)
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <figure
    class="my-4 overflow-hidden rounded-lg border border-bordure"
  >
    <figcaption
      class="flex items-center gap-2 border-b border-bordure bg-survol px-3 py-1.5"
    >
      <span class="font-mono text-xs text-doux">
        {{ cellule.langage === 'javascript' ? 'js' : 'ts' }}
      </span>
      <span
        v-if="Object.keys(cellule.requetes).length"
        class="font-mono text-xs text-faible"
      >hub: {{ Object.keys(cellule.requetes).join(', ') }}</span>
      <button
        class="ml-auto rounded border border-forte px-2 py-0.5 text-xs hover:bg-survol disabled:opacity-50"
        :disabled="occupe"
        @click="executer"
      >{{ occupe ? 'Exécution…' : 'Exécuter' }}</button>
    </figcaption>

    <pre
      class="overflow-x-auto bg-survol p-3 font-mono text-xs"
    >{{ cellule.code.trim() }}</pre>

    <div
      v-if="erreur"
      class="border-t border-alerte-bordure bg-alerte-fond p-3 text-xs text-alerte"
    >{{ erreur }}</div>

    <div v-else-if="resultat" class="border-t border-bordure">
      <pre
        v-if="resultat.stdout.trim()"
        class="overflow-x-auto p-3 font-mono text-xs"
      >{{ resultat.stdout.trim() }}</pre>
      <pre
        v-if="resultat.stderr.trim()"
        class="overflow-x-auto p-3 font-mono text-xs text-erreur"
      >{{ resultat.stderr.trim() }}</pre>
      <p class="px-3 pb-2 text-xs text-faible">
        code {{ resultat.code }} · {{ resultat.duree }} ms
      </p>
    </div>
  </figure>
</template>
