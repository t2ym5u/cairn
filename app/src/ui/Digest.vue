<script setup lang="ts">
import { computed } from 'vue'
import { resume } from '../domain/agenda'
import type { Entity } from '../domain/types'
import { useSettings } from './settings-context'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entities: Entity[] }>()
const emit = defineEmits<{ agenda: [] }>()

const settings = useSettings()
const signals = computed(() =>
  resume(
    props.entities,
    Date.now(),
    settings.value.dormantThreshold,
    settings.value.seuilInbox,
  ),
)
</script>

<template>
  <section
    v-if="signals.length"
    class="mb-6 rounded-lg border border-bordure bg-surface p-4"
  >
    <div class="mb-2 flex items-baseline justify-between gap-4">
      <h2 class="text-sm font-semibold">{{ t('digest.today') }}</h2>
      <button
        type="button"
        class="text-xs text-lien underline-offset-2 hover:underline"
        @click="emit('agenda')"
      >
        {{ t('digest.openAgenda') }}
      </button>
    </div>

    <ul class="space-y-1">
      <li v-for="s in signals" :key="s.key" class="flex items-baseline gap-2 text-sm">
        <span
          class="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
          :class="s.gravite === 'alerte' ? 'bg-alerte' : 'bg-faible'"
        />
        <span :class="s.gravite === 'alerte' ? 'text-alerte' : ''">{{
          t(`signal.${s.key}`, s.params)
        }}</span>
      </li>
    </ul>
  </section>
</template>
