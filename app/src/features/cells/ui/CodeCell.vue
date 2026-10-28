<script setup lang="ts">
import { computed, ref } from 'vue'
import { isAggregate } from '../../hub/domain/hub'
import { readEmitted } from '../domain/emitted'
import { mergeVariables, preamble, type Variables } from '../domain/preamble'
import type { Cell } from '../../../domain/render'
import type { IndexPort, RunnerPort, QueryOutput } from '../../../ports'
import { useT } from '../../../ui/i18n-context'
import { messageOf } from '../../../domain/errors'

const t = useT()

const props = defineProps<{
  cell: Cell
  runner: RunnerPort
  index: IndexPort
  /** Vault-wide values, from the settings. */
  vaultVariables?: Variables
  /** The note's own values, from its frontmatter. They win over the vault. */
  noteVariables?: Variables
  /** What the note's earlier cells assigned to `vars`. They win over both. */
  runVariables?: Variables
}>()
const emit = defineEmits<{
  output: [end: number, text: string]
  /** Values this run assigned to `vars`, for the next cell of the note. */
  variables: [values: Variables]
}>()

const result = ref<QueryOutput>()
/** What the cell printed, the emitted values taken back out. */
const printed = ref('')
/** What the cell will actually see, for the badge above it. */
const variables = computed(() =>
  mergeVariables(props.vaultVariables, props.noteVariables, props.runVariables),
)

const error = ref<string>()
const busy = ref(false)

/**
 * Runs the queries declared at the head, then injects their results as a `hub`
 * constant ahead of the code (ADR-0006). The cell itself touches neither disk
 * nor network.
 */
async function run() {
  busy.value = true
  error.value = undefined
  result.value = undefined
  printed.value = ''
  try {
    const data: Record<string, unknown> = {}
    for (const [name, criterion] of Object.entries(props.cell.queries)) {
      data[name] = isAggregate(criterion)
        ? await props.index.agreger(criterion)
        : (await props.index.chercher(criterion)).map((r) => r.entity)
    }

    const prelude = preamble(data, variables.value)
    const r = await props.runner.run(prelude + props.cell.code, props.cell.lang)
    result.value = r

    // The emitted values travel on standard output, so they are taken out
    // before anything is shown or written back into the note.
    const emitted = readEmitted(r.stdout)
    printed.value = emitted.text
    if (Object.keys(emitted.variables).length) emit('variables', emitted.variables)

    const text = [emitted.text, r.stderr]
      .filter((x) => x.trim())
      .join('\n')
      .trim()
    if (text) emit('output', props.cell.end, text)
  } catch (e) {
    error.value = messageOf(e, t)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <figure class="my-4 overflow-hidden rounded-lg border border-bordure">
    <figcaption
      class="flex items-center gap-2 border-b border-bordure bg-survol px-3 py-1.5"
    >
      <span class="font-mono text-xs text-doux">
        {{ cell.lang === 'javascript' ? 'js' : 'ts' }}
      </span>
      <span v-if="Object.keys(cell.queries).length" class="font-mono text-xs text-faible"
        >hub: {{ Object.keys(cell.queries).join(', ') }}</span
      >
      <span
        v-if="Object.keys(variables).length"
        class="font-mono text-xs text-faible"
        :title="t('cells.availableVariables')"
        >vars: {{ Object.keys(variables).join(', ') }}</span
      >
      <!--
        What an earlier cell computed is state one cannot see in the note.
        Naming it here is what keeps it from being a surprise.
      -->
      <span
        v-if="Object.keys(runVariables ?? {}).length"
        class="font-mono text-xs text-lien"
        :title="t('cells.computedVariables')"
        >↻ {{ Object.keys(runVariables ?? {}).join(', ') }}</span
      >
      <button
        type="button"
        class="ml-auto rounded border border-forte px-2 py-0.5 text-xs hover:bg-survol disabled:opacity-50"
        :disabled="busy"
        @click="run"
      >
        {{ t(busy ? 'cells.running' : 'cells.run') }}
      </button>
    </figcaption>

    <pre class="overflow-x-auto bg-survol p-3 font-mono text-xs">{{
      cell.code.trim()
    }}</pre>

    <div
      v-if="error"
      class="border-t border-alerte-bordure bg-alerte-fond p-3 text-xs text-alerte"
    >
      {{ error }}
    </div>

    <div v-else-if="result" class="border-t border-bordure">
      <pre v-if="printed.trim()" class="overflow-x-auto p-3 font-mono text-xs">{{
        printed.trim()
      }}</pre>
      <pre
        v-if="result.stderr.trim()"
        class="overflow-x-auto p-3 font-mono text-xs text-erreur"
      >{{ result.stderr.trim() }}</pre>
      <p class="px-3 pb-2 text-xs text-faible">
        code {{ result.code }} · {{ result.duration }} ms
      </p>
    </div>
  </figure>
</template>
