<script setup lang="ts">
/**
 * Indexing the vault for semantic search, with its progress and its stop.
 *
 * The one operation in this product that takes minutes. It therefore says
 * where it is, and can be stopped — a progress bar that cannot be cancelled is
 * a hostage situation.
 */
import { computed, onMounted, ref } from 'vue'
import { messageOf } from '../../../domain/errors'
import type { Entity } from '../../../domain/types'
import type { EmbedderPort, IndexPort } from '../../../ports'
import { useT } from '../../../ui/i18n-context'
import { textToIndex } from '../domain/embedding'
import { toEmbed, state, batches, type Store } from '../domain/indexing'

const props = defineProps<{
  entities: Entity[]
  index: IndexPort
  embedder: EmbedderPort
}>()

const t = useT()

const stored = ref<Store>({})
const model = ref('')
const available = ref(false)
const busy = ref(false)
const stop = ref(false)
const faits = ref(0)
const total = ref(0)
const error = ref<string>()

const compte = computed(() => state(props.entities, stored.value, model.value))
const part = computed(() => (total.value ? faits.value / total.value : 0))

async function survey() {
  model.value = props.embedder.model
  available.value = await props.embedder.available()
  try {
    stored.value = await props.index.etatEmbeddings()
  } catch {
    // An index not yet open is not an error to show here.
    stored.value = {}
  }
}

onMounted(survey)

async function startIndexing() {
  busy.value = true
  stop.value = false
  error.value = undefined
  try {
    const restants = toEmbed(props.entities, stored.value, model.value)
    total.value = restants.length
    faits.value = 0

    for (const batch of batches(restants)) {
      if (stop.value) break
      const vectors = await props.embedder.plonger(batch.map(textToIndex))
      for (const [i, note] of batch.entries()) {
        await props.index.majEmbedding(note.id, vectors[i], model.value, note.modified)
        // The reading is updated as it goes: an interrupted indexing keeps
        // what it has already done.
        stored.value = {
          ...stored.value,
          [note.id]: { model: model.value, maj: note.modified },
        }
      }
      faits.value += batch.length
    }
  } catch (e) {
    error.value = messageOf(e, t)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="mt-3 border-t border-bordure pt-3">
    <div class="mb-2 flex items-baseline gap-2">
      <span class="text-sm">{{ t('semantic.indexing') }}</span>
      <span class="ml-auto font-mono text-xs text-faible">{{ model }}</span>
    </div>

    <p v-if="!available" class="mb-2 text-xs text-alerte">
      {{ t('semantic.modelMissing', { model }) }}
    </p>

    <p class="mb-2 text-xs text-doux">
      {{ t('semantic.state', { aJour: compte.aJour, total: entities.length }) }}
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
        {{ t('semantic.inProgress', { faits, total }) }}
      </p>
    </div>

    <div class="flex items-center gap-2">
      <button
        type="button"
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol disabled:opacity-50"
        :disabled="busy || !available || !compte.restant"
        @click="startIndexing"
      >
        {{ t('semantic.startIndexing', { n: compte.restant }) }}
      </button>
      <button
        type="button"
        v-if="busy"
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
        @click="stop = true"
      >
        {{ t('semantic.stop') }}
      </button>
    </div>

    <pre
      v-if="error"
      class="mt-2 whitespace-pre-wrap rounded-md bg-alerte-fond p-2 font-sans text-xs text-alerte"
    >{{ error }}</pre>
  </div>
</template>
