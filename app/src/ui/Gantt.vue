<script setup lang="ts">
import { ref } from 'vue'
import type { Entity } from '../domain/types'
import GanttChart from './GanttChart.vue'
import { useT } from './i18n-context'

const t = useT()

defineProps<{ entities: Entity[] }>()
const emit = defineEmits<{ choose: [id: string] }>()

/** Zoom: width of a day in pixels, and span of the window. */
const SCALES = [
  { key: 'serre', label: 'gantt.1month', weeks: 6, width: 20 },
  { key: 'moyen', label: 'gantt.3months', weeks: 14, width: 10 },
  { key: 'large', label: 'gantt.6months', weeks: 28, width: 5 },
] as const

const echelle = ref<(typeof SCALES)[number]>(SCALES[1])
const anchor = ref(new Date())
const whole = ref(false)

function move(sens: -1 | 1) {
  const d = new Date(anchor.value)
  d.setDate(d.getDate() + sens * echelle.value.weeks * 7 * 0.5)
  anchor.value = d
}
</script>

<template>
  <div class="px-6 py-6">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <h1 class="text-xl font-semibold">{{ t('gantt.gantt') }}</h1>

      <label class="flex items-center gap-1.5 text-xs text-doux">
        <input v-model="whole" type="checkbox">
        {{ t('gantt.closedProjects') }}
      </label>

      <div class="ml-auto flex items-center gap-2">
        <button
          type="button"
          class="rounded px-2 py-1 text-sm hover:bg-survol"
          @click="move(-1)"
        >
          ‹
        </button>
        <button
          type="button"
          class="rounded px-2 py-1 text-sm hover:bg-survol"
          @click="move(1)"
        >
          ›
        </button>
        <button
          type="button"
          class="rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
          @click="anchor = new Date()"
        >
          {{ t('gantt.today') }}
        </button>

        <div class="flex rounded-md border border-forte">
          <button
            type="button"
            v-for="e in SCALES"
            :key="e.key"
            class="px-2.5 py-1 text-sm first:rounded-l-md last:rounded-r-md"
            :class="echelle.key === e.key ? 'bg-actif' : 'hover:bg-survol'"
            @click="echelle = e"
          >
            {{ t(e.label) }}
          </button>
        </div>
      </div>
    </div>

    <GanttChart
      :entities="entities"
      :echelle="echelle"
      :anchor="anchor"
      :whole="whole"
      @choose="emit('choose', $event)"
    />
  </div>
</template>
