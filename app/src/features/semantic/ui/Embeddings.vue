<script setup lang="ts">
/**
 * Indexing the vault for semantic search, with its progress and its stop.
 *
 * The one operation in this product that takes minutes. It therefore says
 * where it is, and can be stopped — a progress bar that cannot be cancelled is
 * a hostage situation.
 */
import { computed, onMounted, ref } from 'vue'
import { messageDe } from '../../../domain/errors'
import type { Entity } from '../../../domain/types'
import type { EmbedderPort, IndexPort } from '../../../ports'
import { useT } from '../../../ui/i18n-context'
import { texteAIndexer } from '../domain/embedding'
import { aEmbarquer, etat, lots, type Stocke } from '../domain/indexing'

const props = defineProps<{
  entities: Entity[]
  index: IndexPort
  embedder: EmbedderPort
}>()

const t = useT()

const stocke = ref<Stocke>({})
const modele = ref('')
const disponible = ref(false)
const busy = ref(false)
const stop = ref(false)
const faits = ref(0)
const total = ref(0)
const error = ref<string>()

const compte = computed(() => etat(props.entities, stocke.value, modele.value))
const part = computed(() => (total.value ? faits.value / total.value : 0))

async function relever() {
  modele.value = props.embedder.modele
  disponible.value = await props.embedder.disponible()
  try {
    stocke.value = await props.index.etatEmbeddings()
  } catch {
    // Un index pas encore ouvert n'est pas une erreur à afficher ici.
    stocke.value = {}
  }
}

onMounted(relever)

async function indexer() {
  busy.value = true
  stop.value = false
  error.value = undefined
  try {
    const restants = aEmbarquer(props.entities, stocke.value, modele.value)
    total.value = restants.length
    faits.value = 0

    for (const lot of lots(restants)) {
      if (stop.value) break
      const vecteurs = await props.embedder.plonger(lot.map(texteAIndexer))
      for (const [i, note] of lot.entries()) {
        await props.index.majEmbedding(note.id, vecteurs[i], modele.value, note.modified)
        // Le relevé est mis à jour au fur et à mesure : une indexation
        // interrompue garde ce qu'elle a déjà fait.
        stocke.value = {
          ...stocke.value,
          [note.id]: { modele: modele.value, maj: note.modified },
        }
      }
      faits.value += lot.length
    }
  } catch (e) {
    error.value = messageDe(e, t)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="mt-3 border-t border-bordure pt-3">
    <div class="mb-2 flex items-baseline gap-2">
      <span class="text-sm">{{ t('semantic.indexation') }}</span>
      <span class="ml-auto font-mono text-xs text-faible">{{ modele }}</span>
    </div>

    <p v-if="!disponible" class="mb-2 text-xs text-alerte">
      {{ t('semantic.modeleAbsent', { modele }) }}
    </p>

    <p class="mb-2 text-xs text-doux">
      {{ t('semantic.etat', { aJour: compte.aJour, total: entities.length }) }}
    </p>

    <div v-if="busy" class="mb-2">
      <div
        class="h-1.5 overflow-hidden rounded-full"
        :style="{ background: 'var(--viz-piste)' }"
      >
        <div
          class="h-full rounded-r-[4px] transition-[width]"
          :style="{ width: `${part * 100}%`, background: 'var(--viz-serie-1)' }"
        />
      </div>
      <p class="mt-1 text-xs text-doux">
        {{ t('semantic.enCours', { faits, total }) }}
      </p>
    </div>

    <div class="flex items-center gap-2">
      <button
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol disabled:opacity-50"
        :disabled="busy || !disponible || !compte.restant"
        @click="indexer"
      >
        {{ t('semantic.indexer', { n: compte.restant }) }}
      </button>
      <button
        v-if="busy"
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
        @click="stop = true"
      >
        {{ t('semantic.arreter') }}
      </button>
    </div>

    <pre
      v-if="error"
      class="mt-2 whitespace-pre-wrap rounded-md bg-alerte-fond p-2 font-sans text-xs text-alerte"
      >{{ error }}</pre>
  </div>
</template>
