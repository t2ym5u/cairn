<script setup lang="ts">
import { computed, ref } from 'vue'
import { isAggregate } from '../../hub/domain/hub'
import { mergeVariables, preamble, type Variables } from '../domain/preamble'
import type { Cell } from '../../../domain/render'
import type { IndexPort, RunnerPort, QueryOutput } from '../../../ports'
import { useT } from '../../../ui/i18n-context'
import { messageDe } from '../../../domain/errors'

const t = useT()

const props = defineProps<{
  cell: Cell
  runner: RunnerPort
  index: IndexPort
  /** Vault-wide values, from the settings. */
  variablesCoffre?: Variables
  /** The note's own values, from its frontmatter. They win. */
  variablesNote?: Variables
}>()
const emit = defineEmits<{ output: [end: number, text: string] }>()

const result = ref<QueryOutput>()
/** What the cell will actually see, for the badge above it. */
const variables = computed(() =>
  mergeVariables(props.variablesCoffre, props.variablesNote),
)

const error = ref<string>()
const busy = ref(false)

/**
 * Runs the queries declared at the head, then injects their results as a `hub`
 * constant ahead of the code (ADR-0006). The cell itself touches neither disk
 * nor network.
 */
async function executer() {
  busy.value = true
  error.value = undefined
  result.value = undefined
  try {
    const data: Record<string, unknown> = {}
    for (const [name, criterion] of Object.entries(props.cell.queries)) {
      data[name] = isAggregate(criterion)
        ? await props.index.agreger(criterion)
        : (await props.index.chercher(criterion)).map((r) => r.entity)
    }

    const prelude = preamble(
      data,
      mergeVariables(props.variablesCoffre, props.variablesNote),
    )
    const r = await props.runner.executer(prelude + props.cell.code, props.cell.langage)
    result.value = r

    const text = [r.stdout, r.stderr]
      .filter((x) => x.trim())
      .join('\n')
      .trim()
    if (text) emit('output', props.cell.end, text)
  } catch (e) {
    error.value = messageDe(e, t)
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
        {{ cell.langage === 'javascript' ? 'js' : 'ts' }}
      </span>
      <span v-if="Object.keys(cell.queries).length" class="font-mono text-xs text-faible"
        >hub: {{ Object.keys(cell.queries).join(', ') }}</span
      >
      <span
        v-if="Object.keys(variables).length"
        class="font-mono text-xs text-faible"
        :title="t('cells.variablesDisponibles')"
        >vars: {{ Object.keys(variables).join(', ') }}</span
      >
      <button
        class="ml-auto rounded border border-forte px-2 py-0.5 text-xs hover:bg-survol disabled:opacity-50"
        :disabled="busy"
        @click="executer"
      >
        {{ t(busy ? 'cells.execution' : 'cells.executer') }}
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
      <pre v-if="result.stdout.trim()" class="overflow-x-auto p-3 font-mono text-xs">{{
        result.stdout.trim()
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
