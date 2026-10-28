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
import { computed } from 'vue'
import type { Refusal } from '../../../domain/creation'
import type { LimitMode } from '../../../domain/settings'
import { useT } from '../../../ui/i18n-context'

const props = defineProps<{
  refusal: Refusal
  /** `warn` leaves a way past; `block` is the decision ADR-0014 took. */
  mode: LimitMode
}>()
const emit = defineEmits<{
  /** Pause this project, then carry on with what was refused. */
  liberer: [id: string]
  /** Carry on without freeing anything. Only reachable in `warn` mode. */
  passer: []
  cancel: []
}>()

const t = useT()

/**
 * Whether the refusal reaches past the area currently on screen.
 *
 * The limit counts the whole vault while every view is filtered, so the
 * refusal can name five projects when the board shows two. Said plainly it
 * is a rule; left unsaid it reads as a bug.
 */
const acrossAreas = computed(() => {
  const areas = new Set(props.refusal.aLiberer.map((p) => p.area ?? ''))
  return areas.size > 1
})
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-voile p-8">
    <div
      class="w-[32rem] max-w-full rounded-xl border border-bordure bg-surface p-5 shadow-xl"
    >
      <h2 class="text-sm font-semibold">{{ t('review.limit.title') }}</h2>
      <p class="mt-1 text-sm text-doux">
        {{
          t('review.limit.explanation', {
            actifs: refusal.actifs,
            limite: refusal.limite,
          })
        }}
      </p>
      <p v-if="acrossAreas" class="mt-2 text-xs text-doux">
        {{ t('review.limit.allAreas') }}
      </p>
      <p class="mt-2 text-xs text-doux">{{ t('review.limit.why') }}</p>
      <p v-if="mode === 'warn'" class="mt-2 text-xs text-alerte">
        {{ t('review.limit.warnMode') }}
      </p>

      <p class="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-doux">
        {{ t('review.limit.whichToFree') }}
      </p>
      <ul
        class="mb-4 max-h-64 divide-y divide-douce overflow-y-auto rounded-lg border border-bordure"
      >
        <li v-for="p in refusal.aLiberer" :key="p.id">
          <button
            type="button"
            class="flex w-full items-baseline gap-3 px-3 py-2 text-left hover:bg-survol"
            @click="emit('liberer', p.id)"
          >
            <span class="min-w-0 flex-1 truncate text-sm">{{ p.title }}</span>
            <span
              v-if="p.area"
              class="shrink-0 rounded-full bg-survol px-2 py-0.5 text-xs text-doux"
            >
              {{ p.area }}
            </span>
            <span class="shrink-0 font-mono text-xs text-faible">
              {{ p.modified.slice(0, 10) }}
            </span>
          </button>
        </li>
      </ul>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
          @click="emit('cancel')"
        >
          {{ t('review.limit.cancel') }}
        </button>
        <!--
          Deliberately the plain button and not the prominent one: freeing a
          project is what the dialogue is for, carrying on is the exception
          one chose to allow.
        -->
        <button
          v-if="mode === 'warn'"
          type="button"
          class="rounded-md px-3 py-1.5 text-sm text-doux hover:bg-survol hover:text-texte"
          :title="t('review.limit.anywayHint')"
          @click="emit('passer')"
        >
          {{ t('review.limit.anyway') }}
        </button>
      </div>
    </div>
  </div>
</template>
