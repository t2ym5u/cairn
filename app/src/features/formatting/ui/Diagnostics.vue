<script setup lang="ts">
/**
 * What the note's author alone can fix, listed above the note.
 *
 * Folded to a single line by default. A diagnostics panel that opens itself is
 * read once and ignored from then on — and these are suggestions, not errors:
 * a dead link very often means « that note is still to be written ».
 *
 * **Each line takes you there.** The line number it used to show was a
 * coordinate that only exists in the source editor, and the mode one switches
 * to in order to fix things is the block one, where there are no lines at all.
 * So the number stays where it means something, and everywhere else the
 * gesture replaces it.
 */
import { computed, ref } from 'vue'
import { useT } from '../../../ui/i18n-context'
import type { Diagnostic } from '../domain/lint'

const props = defineProps<{
  diagnostics: Diagnostic[]
  mode: 'apercu' | 'edition' | 'source'
}>()
const emit = defineEmits<{ locate: [d: Diagnostic] }>()

const t = useT()
const isOpen = ref(false)

const alertes = computed(() => props.diagnostics.filter((d) => d.gravite === 'alerte'))
</script>

<template>
  <section v-if="diagnostics.length" class="mb-6">
    <button
      type="button"
      class="flex items-center gap-2 rounded px-1 py-0.5 text-xs hover:bg-survol"
      :class="alertes.length ? 'text-alerte' : 'text-doux'"
      @click="isOpen = !isOpen"
    >
      <span>{{ isOpen ? '▾' : '▸' }}</span>
      <span>{{ t('formatting.problems', { n: diagnostics.length }) }}</span>
    </button>

    <ul v-if="isOpen" class="mt-2 space-y-1 rounded-lg border border-bordure p-3">
      <li v-for="(d, i) in diagnostics" :key="i">
        <button
          type="button"
          class="flex w-full items-baseline gap-2 rounded px-1 py-0.5 text-left text-xs hover:bg-survol"
          :title="t('formatting.goTo')"
          @click="emit('locate', d)"
        >
          <span v-if="mode === 'source'" class="w-16 shrink-0 tabular-nums text-faible">
            {{ d.line === null ? '—' : t('formatting.line', { n: d.line + 1 }) }}
          </span>
          <span :class="d.gravite === 'alerte' ? 'text-alerte' : 'text-doux'">
            {{ t(d.cle, d.params) }}
          </span>
          <span class="ml-auto shrink-0 text-faible">→</span>
        </button>
      </li>
    </ul>
  </section>
</template>
