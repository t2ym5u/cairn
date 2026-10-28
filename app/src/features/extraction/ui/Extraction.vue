<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { toMarkdown } from '../domain/extraction'
import { propose, type Draft } from '../domain/entities'
import type { Entity, Meeting } from '../../../domain/types'
import type { Extraction, ExtractorPort, ExtractionEngine } from '../../../ports'
import { useSettings } from '../../../ui/settings-context'
import { useT } from '../../../ui/i18n-context'
import { messageOf } from '../../../domain/errors'

const t = useT()

const props = defineProps<{
  extractor: ExtractorPort
  transcription: string
  meeting: Meeting
  entities: Entity[]
}>()
const emit = defineEmits<{
  extracted: [markdown: string, result: Extraction]
  create: [drafts: Draft[]]
}>()

const LABEL: Record<ExtractionEngine, string> = {
  ollama: 'Ollama (local)',
  claude: 'Claude (API)',
}

const settings = useSettings()
const engines = ref<ExtractionEngine[]>([])
const engine = ref<ExtractionEngine>(settings.value.moteurExtraction)
const busy = ref(false)
const error = ref<string>()

/** Proposals reviewed before creation: nothing enters the vault unapproved. */
const drafts = ref<Draft[]>([])
const selected = ref<Set<number>>(new Set())

const keptCount = computed(() => selected.value.size)

onMounted(async () => {
  engines.value = await props.extractor.moteursDisponibles()
  // The preferred engine when available, otherwise the first that is.
  if (!engines.value.includes(engine.value)) engine.value = engines.value[0]
})

async function extract() {
  busy.value = true
  error.value = undefined
  try {
    const r = await props.extractor.extract(props.transcription, engine.value)
    emit('extracted', toMarkdown(r), r)

    const propositions = propose(r, props.meeting, props.entities)
    drafts.value = propositions
    // What already exists stays visible but unticked: no duplication by default.
    selected.value = new Set(
      propositions.map((e, i) => (e.already ? -1 : i)).filter((i) => i >= 0),
    )
  } catch (e) {
    error.value = messageOf(e, t)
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
      <span class="text-sm font-medium">{{ t('extraction.actionsAndDecisions') }}</span>

      <select
        v-model="engine"
        class="ml-auto rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
        :disabled="busy || !engines.length"
      >
        <option v-for="m in engines" :key="m" :value="m">{{ LABEL[m] }}</option>
      </select>

      <button
        type="button"
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol disabled:opacity-50"
        :disabled="busy || !engines.length"
        @click="extract"
      >
        {{ busy ? t('extraction.extracting') : t('extraction.extract') }}
      </button>
    </div>

    <p v-if="!engines.length" class="mt-2 text-xs text-doux">
      <!-- The markup is part of the message: a sentence does not translate in pieces. -->
      <!-- v-html : message du catalogue : notre texte -->
      <span v-html="t('extraction.noEngine')" />
    </p>

    <pre
      v-if="error"
      class="mt-3 whitespace-pre-wrap rounded-md bg-alerte-fond p-3 font-sans text-xs text-alerte"
    >{{ error }}</pre>

    <div v-if="drafts.length" class="mt-4 border-t border-bordure pt-3">
      <p class="mb-2 text-xs text-doux">
        {{ t('extraction.reviewHint') }}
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
            >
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
                <template v-if="e.already">
                  {{ t('extraction.alreadyCreated') }}</template
                >
              </span>
            </span>
          </label>
        </li>
      </ul>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
          :disabled="!keptCount"
          @click="create"
        >
          {{ t('extraction.createEntities', { n: keptCount }) }}
        </button>
        <button
          type="button"
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
          @click="drafts = []"
        >
          {{ t('extraction.dismiss') }}
        </button>
      </div>
    </div>
  </section>
</template>
