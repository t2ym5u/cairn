<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { versMarkdown } from '../domain/extraction'
import { propose, type Esquisse } from '../domain/entities'
import type { Entity, Meeting } from '../../../domain/types'
import type { Extraction, ExtractorPort, MoteurExtraction } from '../../../ports'
import { useReglages } from '../../../ui/settings-context'
import { useT } from '../../../ui/i18n-context'
import { messageDe } from '../../../domain/errors'

const t = useT()

const props = defineProps<{
  extractor: ExtractorPort
  transcription: string
  meeting: Meeting
  entities: Entity[]
}>()
const emit = defineEmits<{
  extracted: [markdown: string, result: Extraction]
  create: [drafts: Esquisse[]]
}>()

const LIBELLE: Record<MoteurExtraction, string> = {
  ollama: 'Ollama (local)',
  claude: 'Claude (API)',
}

const settings = useReglages()
const moteurs = ref<MoteurExtraction[]>([])
const moteur = ref<MoteurExtraction>(settings.value.moteurExtraction)
const busy = ref(false)
const error = ref<string>()

/** Proposals reviewed before creation: nothing enters the vault unapproved. */
const drafts = ref<Esquisse[]>([])
const selected = ref<Set<number>>(new Set())

const nbRetenues = computed(() => selected.value.size)

onMounted(async () => {
  moteurs.value = await props.extractor.moteursDisponibles()
  // The preferred engine when available, otherwise the first that is.
  if (!moteurs.value.includes(moteur.value)) moteur.value = moteurs.value[0]
})

async function extraire() {
  busy.value = true
  error.value = undefined
  try {
    const r = await props.extractor.extraire(props.transcription, moteur.value)
    emit('extracted', versMarkdown(r), r)

    const propositions = propose(r, props.meeting, props.entities)
    drafts.value = propositions
    // What already exists stays visible but unticked: no duplication by default.
    selected.value = new Set(
      propositions.map((e, i) => (e.deja ? -1 : i)).filter((i) => i >= 0),
    )
  } catch (e) {
    error.value = messageDe(e, t)
  } finally {
    busy.value = false
  }
}

function toggle(i: number) {
  const s = new Set(selected.value)
  if (s.has(i)) s.delete(i)
  else s.add(i)
  selected.value = s
}

function create() {
  emit(
    'create',
    drafts.value.filter((_, i) => selected.value.has(i)),
  )
  drafts.value = []
  selected.value = new Set()
}
</script>

<template>
  <section class="mb-6 rounded-lg border border-bordure p-4">
    <div class="flex flex-wrap items-center gap-3">
      <span class="text-sm font-medium">{{ t('extraction.actionsEtDecisions') }}</span>

      <select
        v-model="moteur"
        class="ml-auto rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
        :disabled="busy || !moteurs.length"
      >
        <option v-for="m in moteurs" :key="m" :value="m">{{ LIBELLE[m] }}</option>
      </select>

      <button
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol disabled:opacity-50"
        :disabled="busy || !moteurs.length"
        @click="extraire"
      >
        {{ busy ? 'Extraction…' : 'Extraire' }}
      </button>
    </div>

    <p v-if="!moteurs.length" class="mt-2 text-xs text-doux">
      <!-- Le balisage fait partie du message : une phrase ne se traduit pas en morceaux. -->
      <!-- eslint-disable-next-line vue/no-v-html -- message du catalogue : notre texte -->
      <span v-html="t('extraction.aucunMoteurDisponible')" />
    </p>

    <pre
      v-if="error"
      class="mt-3 whitespace-pre-wrap rounded-md bg-alerte-fond p-3 font-sans text-xs text-alerte"
      >{{ error }}</pre>

    <div v-if="drafts.length" class="mt-4 border-t border-bordure pt-3">
      <p class="mb-2 text-xs text-doux">
        {{ t('extraction.relisAvantDeCreerLes') }}
      </p>

      <ul class="mb-3 space-y-1">
        <li v-for="(e, i) in drafts" :key="i">
          <label
            class="flex cursor-pointer items-start gap-2 rounded px-1 py-1 hover:bg-survol"
          >
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="selected.has(i)"
              @change="toggle(i)"
            />
            <span class="min-w-0 flex-1">
              <span class="block text-sm">{{ e.title }}</span>
              <span class="block text-xs text-faible">
                {{
                  t(e.genre === 'action' ? 'extraction.action' : 'extraction.decision')
                }}
                <template v-if="e.genre === 'action' && e.assigneA">
                  · {{ e.assigneA }}
                </template>
                <template v-if="e.genre === 'action' && e.due"> · {{ e.due }} </template>
                <template v-if="e.genre === 'decision' && e.choice">
                  · {{ e.choice }}
                </template>
                <template v-if="e.deja"> {{ t('extraction.dejaCreee') }}</template>
              </span>
            </span>
          </label>
        </li>
      </ul>

      <div class="flex items-center gap-2">
        <button
          class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
          :disabled="!nbRetenues"
          @click="create"
        >
          {{ t('extraction.creerEntites', { n: nbRetenues }) }}
        </button>
        <button
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
          @click="drafts = []"
        >
          {{ t('extraction.ignorer') }}
        </button>
      </div>
    </div>
  </section>
</template>
