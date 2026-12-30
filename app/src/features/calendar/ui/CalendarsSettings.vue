<script setup lang="ts">
/** The subscribed calendars: a list one adds rows to, not a single setting. */
import type { Calendar, Settings } from '../../api'
import { useT } from '../../ui-api'

const t = useT()

const props = defineProps<{ settings: Settings }>()
const emit = defineEmits<{ update: [patch: Partial<Settings>] }>()

let counter = 0
const freeId = () => `cal-${Date.now().toString(36)}-${counter++}`

const add = () =>
  emit('update', {
    calendriers: [
      ...props.settings.calendriers,
      { id: freeId(), name: 'Nouveau calendrier', url: '', active: true },
    ],
  })

const change = (id: string, patch: Partial<Calendar>) =>
  emit('update', {
    calendriers: props.settings.calendriers.map((c) =>
      c.id === id ? { ...c, ...patch } : c,
    ),
  })

const remove = (id: string) =>
  emit('update', { calendriers: props.settings.calendriers.filter((c) => c.id !== id) })

const box =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <div class="mt-3">
    <div v-for="c in settings.calendriers" :key="c.id" class="mb-2">
      <div class="mb-1 flex items-center gap-2">
        <input
          type="checkbox"
          :checked="c.active"
          :title="t(c.active ? 'settings.shown' : 'settings.hidden')"
          @change="change(c.id, { active: ($event.target as HTMLInputElement).checked })"
        >
        <input
          type="text"
          :value="c.name"
          :placeholder="t('settings.name')"
          :class="`${box} min-w-0 flex-1`"
          @change="change(c.id, { name: ($event.target as HTMLInputElement).value })"
        >
        <button
          type="button"
          class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
          :title="t('settings.remove')"
          @click="remove(c.id)"
        >
          ✕
        </button>
      </div>
      <input
        type="url"
        :value="c.url"
        :placeholder="t('settings.calendarUrlSample')"
        :class="`${box} w-full font-mono text-xs`"
        @change="change(c.id, { url: ($event.target as HTMLInputElement).value })"
      >
    </div>

    <button
      type="button"
      class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      @click="add"
    >
      {{ t('settings.addCalendar') }}
    </button>
  </div>
</template>
