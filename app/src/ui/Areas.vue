<script setup lang="ts">
/**
 * Renaming, merging and **splitting** a domain across the vault.
 *
 * The tag manager's gesture, with one addition that changes everything: a
 * domain rarely needs renaming, it needs **dividing**. « ORS » turns out to
 * be three applications, and no global rename can say which note is which.
 *
 * Hence one target field and two scopes: the whole domain, or the notes
 * ticked. The filter above the list is what makes the second one tractable —
 * typing « nova » over two hundred notes, selecting what shows, moving it.
 *
 * `inline` renders it as a section of the Entretien page rather than as a
 * popover: splitting a domain is a sitting-down job, and the toolbar it hung
 * from was full. See `TagManager.vue`, which carries the same pair of shapes.
 */
import { computed, ref } from 'vue'
import { areaInventory, normaliseArea } from '../domain/fields'
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entities: Entity[]; inline?: boolean }>()
const emit = defineEmits<{
  /** `ids` absent means « every note of this domain ». */
  apply: [from: string, to: string, ids?: string[]]
}>()

const isOpen = ref(false)
const edited = ref<string>()
const typed = ref('')
const filter = ref('')
const picked = ref<string[]>([])

const areas = computed(() => areaInventory(props.entities))

/** Renaming onto an existing domain merges them: it is the same write. */
const merged = computed(() => {
  const target = normaliseArea(typed.value)
  return !!target && target !== edited.value && areas.value.some((a) => a.area === target)
})

const ofArea = computed(() =>
  props.entities.filter((e) => (e.area ?? '').trim() === edited.value),
)

const shown = computed(() => {
  const q = filter.value.trim().toLowerCase()
  if (!q) return ofArea.value
  return ofArea.value.filter(
    (e) => e.title.toLowerCase().includes(q) || e.id.toLowerCase().includes(q),
  )
})

/** Ticks every note the filter leaves visible — the heart of a split. */
const allShown = computed(
  () => shown.value.length > 0 && shown.value.every((e) => picked.value.includes(e.id)),
)

function toggleAll() {
  const ids = shown.value.map((e) => e.id)
  picked.value = allShown.value
    ? picked.value.filter((id) => !ids.includes(id))
    : [...new Set([...picked.value, ...ids])]
}

function toggle(id: string) {
  picked.value = picked.value.includes(id)
    ? picked.value.filter((x) => x !== id)
    : [...picked.value, id]
}

function start(area: string) {
  edited.value = area
  typed.value = area
  filter.value = ''
  picked.value = []
}

function stop() {
  edited.value = undefined
  picked.value = []
  filter.value = ''
}

function renameAll() {
  const target = normaliseArea(typed.value)
  if (!edited.value || target === edited.value) return stop()
  emit('apply', edited.value, target)
  stop()
}

function moveSelection() {
  const target = normaliseArea(typed.value)
  if (!edited.value || !picked.value.length || target === edited.value) return
  emit('apply', edited.value, target, [...picked.value])
  stop()
}

/** Closing also drops a selection in progress: it belonged to that panel. */
function togglePanel() {
  if (isOpen.value) stop()
  isOpen.value = !isOpen.value
}

function remove() {
  if (!edited.value) return
  emit('apply', edited.value, '')
  stop()
}
</script>

<template>
  <section :class="inline ? 'mb-6 rounded-lg border border-bordure p-4' : 'relative'">
    <h2 v-if="inline" class="mb-1 text-sm font-medium">{{ t('areas.areas') }}</h2>

    <button
      type="button"
      v-else
      class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      :title="t('areas.subtitle')"
      @click="togglePanel"
    >
      {{ t('areas.areas') }}
    </button>

    <div
      v-if="inline || isOpen"
      :class="
        inline
          ? ''
          : 'absolute right-0 z-20 mt-1 max-h-[32rem] w-96 overflow-y-auto rounded-lg border border-bordure bg-surface p-3 shadow-lg'
      "
    >
      <p class="mb-2 text-xs text-doux">{{ t('areas.hint') }}</p>

      <p v-if="!areas.length" class="text-sm text-doux">{{ t('areas.empty') }}</p>

      <div
        v-for="a in areas"
        :key="a.area"
        class="border-b border-douce py-1 last:border-0"
      >
        <button
          type="button"
          v-if="edited !== a.area"
          class="flex w-full items-baseline gap-2 rounded px-1 py-1 text-left hover:bg-survol"
          @click="start(a.area)"
        >
          <span class="min-w-0 flex-1 truncate text-sm">{{ a.area }}</span>
          <span class="shrink-0 text-xs tabular-nums text-faible">{{ a.nombre }}</span>
        </button>

        <div v-else class="py-1">
          <div class="flex items-center gap-1">
            <input
              v-model="typed"
              type="text"
              :aria-label="t('areas.target')"
              class="min-w-0 flex-1 rounded border border-forte bg-transparent px-1.5 py-1 text-sm outline-none focus:border-focus"
              @keydown.enter="renameAll"
              @keydown.esc="stop"
            >
            <button
              type="button"
              class="shrink-0 rounded px-1.5 py-1 text-xs hover:bg-survol"
              @click="renameAll"
            >
              {{ merged ? t('areas.merge') : t('areas.renameAll') }}
            </button>
            <button
              type="button"
              class="shrink-0 rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
              :title="t('areas.removeFromAll')"
              @click="remove"
            >
              {{ t('areas.remove') }}
            </button>
          </div>

          <!--
            The split. A global rename cannot say which of two hundred notes
            belongs to which application; this list can, and the filter is
            what makes saying it a matter of seconds rather than an evening.
          -->
          <input
            v-model="filter"
            type="search"
            :placeholder="t('areas.filterNotes')"
            class="mt-2 w-full rounded border border-forte bg-transparent px-1.5 py-1 text-xs outline-none placeholder:text-faible focus:border-focus"
          >

          <div class="mt-1 flex items-center gap-2">
            <button
              type="button"
              class="rounded px-1 py-0.5 text-xs text-doux hover:bg-survol"
              @click="toggleAll"
            >
              {{ allShown ? t('areas.unselectShown') : t('areas.selectShown') }}
            </button>
            <span class="text-xs tabular-nums text-faible">
              {{ t('areas.counted', { shown: shown.length, picked: picked.length }) }}
            </span>
          </div>

          <ul class="mt-1 max-h-56 overflow-y-auto rounded border border-douce">
            <li v-for="e in shown" :key="e.id">
              <button
                type="button"
                class="flex w-full items-baseline gap-2 px-1.5 py-1 text-left text-xs hover:bg-survol"
                @click="toggle(e.id)"
              >
                <span class="w-3 shrink-0 text-faible">{{
                  picked.includes(e.id) ? '☑' : '☐'
                }}</span>
                <span class="min-w-0 flex-1 truncate">{{ e.title }}</span>
                <span class="shrink-0 truncate text-faible">{{ e.id }}</span>
              </button>
            </li>
          </ul>

          <button
            type="button"
            class="mt-2 w-full rounded-md bg-inverse px-2 py-1 text-xs font-medium text-sur-inverse hover:opacity-90 disabled:opacity-40"
            :disabled="!picked.length || normaliseArea(typed) === edited"
            @click="moveSelection"
          >
            {{ t('areas.moveSelection', { n: picked.length }) }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
