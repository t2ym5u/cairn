<script setup lang="ts">
/**
 * The refusal, shown.
 *
 * It offers the way out in the same breath: refusing without saying what to
 * do instead is a wall, and a wall gets worked around — by raising the limit
 * « just this once », which is how a limit dies.
 *
 * The projects are offered least recently touched first, because that is the
 * recommendation and not merely a list.
 */
import type { Refusal } from '../../../domain/creation'
import { useT } from '../../../ui/i18n-context'

defineProps<{ refusal: Refusal }>()
const emit = defineEmits<{
  /** Pause this project, then carry on with what was refused. */
  liberer: [id: string]
  cancel: []
}>()

const t = useT()
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-voile p-8">
    <div
      class="w-[32rem] max-w-full rounded-xl border border-bordure bg-surface p-5 shadow-xl"
    >
      <h2 class="text-sm font-semibold">{{ t('review.limite.titre') }}</h2>
      <p class="mt-1 text-sm text-doux">
        {{
          t('review.limite.explication', { actifs: refusal.actifs, limite: refusal.limite })
        }}
      </p>
      <p class="mt-2 text-xs text-doux">{{ t('review.limite.pourquoi') }}</p>

      <p class="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-doux">
        {{ t('review.limite.quelLiberer') }}
      </p>
      <ul
        class="mb-4 max-h-64 divide-y divide-douce overflow-y-auto rounded-lg border border-bordure"
      >
        <li v-for="p in refusal.aLiberer" :key="p.id">
          <button
            class="flex w-full items-baseline gap-3 px-3 py-2 text-left hover:bg-survol"
            @click="emit('liberer', p.id)"
          >
            <span class="min-w-0 flex-1 truncate text-sm">{{ p.title }}</span>
            <span class="shrink-0 font-mono text-xs text-faible">
              {{ p.modified.slice(0, 10) }}
            </span>
          </button>
        </li>
      </ul>

      <button
        class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
        @click="emit('cancel')"
      >
        {{ t('review.limite.renoncer') }}
      </button>
    </div>
  </div>
</template>
