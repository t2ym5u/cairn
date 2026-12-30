<script setup lang="ts">
/**
 * What can be done to a selection: attach it to a subject, give it a due date.
 *
 * Shared by the sidebar, where one picks by hand, and the search, where one
 * picks by criterion — « everything without a subject » is a query, not two
 * hundred ⌘-clicks. The gesture itself is the host's (`bulkSet`); this only
 * chooses the value and says beforehand what will be left aside.
 */
import { computed, ref } from 'vue'
import { applies, type BulkField } from '../domain/bulk'
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'

const props = defineProps<{
  ids: string[]
  /** The whole vault: the subjects to offer, and the notes behind `ids`. */
  entities: Entity[]
  /** Sets a field on many notes; resolves to whether it went through. */
  bulkSet: (ids: string[], field: BulkField, value: string) => Promise<boolean>
}>()
const emit = defineEmits<{ clear: [] }>()

const t = useT()

const pickedEntities = computed(() => {
  const ids = new Set(props.ids)
  return props.entities.filter((e) => ids.has(e.id))
})
/** How many of the picked notes a field does not exist on: said before, not after. */
const without = (field: BulkField) =>
  pickedEntities.value.filter((e) => !applies(e, field)).length

const subjects = computed(() =>
  props.entities
    .filter((e) => e.type === 'projet')
    .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
)
/**
 * Taking a field off is an explicit choice, never the default.
 *
 * With « none » as the select's empty value, the button read « Detach » until
 * a subject was picked — and the first click on a fresh selection emptied it.
 * Undoable, but the destructive gesture must not be the one you get by not
 * choosing. Project ids are paths ending in `.md`; this cannot be one.
 */
const DETACH = ':detach'
const subject = ref('')
const due = ref('')
const busy = ref(false)

async function run(field: BulkField, value: string) {
  busy.value = true
  try {
    const v = value === DETACH ? '' : value
    if (await props.bulkSet(props.ids, field, v)) emit('clear')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="flex flex-col gap-2 p-3 text-sm" :aria-label="t('bulk.label')">
    <div class="flex items-center justify-between gap-2">
      <span class="font-medium">{{ t('bulk.picked', { n: ids.length }) }}</span>
      <button
        type="button"
        class="rounded px-1.5 text-faible hover:bg-survol hover:text-texte"
        :title="t('bulk.clear')"
        @click="emit('clear')"
      >
        ✕
      </button>
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-xs text-doux">{{ t('bulk.subject') }}</span>
      <div class="flex gap-1">
        <select
          v-model="subject"
          :aria-label="t('bulk.subject')"
          class="min-w-0 flex-1 rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
        >
          <option value="" disabled>{{ t('bulk.chooseSubject') }}</option>
          <option v-for="p in subjects" :key="p.id" :value="p.id">{{ p.title }}</option>
          <option :value="DETACH">{{ t('bulk.noSubject') }}</option>
        </select>
        <button
          type="button"
          class="shrink-0 rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol disabled:opacity-40"
          :disabled="busy || !subject"
          @click="run('project', subject)"
        >
          {{ t(subject === DETACH ? 'bulk.detach' : 'bulk.attach') }}
        </button>
      </div>
      <span v-if="without('project')" class="text-xs text-faible">{{
        t('bulk.noField', { n: without('project') })
      }}</span>
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-xs text-doux">{{ t('bulk.due') }}</span>
      <div class="flex gap-1">
        <input
          v-model="due"
          type="date"
          :aria-label="t('bulk.due')"
          class="min-w-0 flex-1 rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
        >
        <button
          type="button"
          class="shrink-0 rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol disabled:opacity-40"
          :disabled="busy || !due"
          @click="run('due', due)"
        >
          {{ t('bulk.setDue') }}
        </button>
      </div>
      <button
        type="button"
        class="self-start text-xs text-lien underline-offset-2 hover:underline disabled:opacity-40"
        :disabled="busy"
        @click="run('due', '')"
      >
        {{ t('bulk.clearDue') }}
      </button>
      <span v-if="without('due')" class="text-xs text-faible">{{
        t('bulk.noField', { n: without('due') })
      }}</span>
    </div>
  </section>
</template>
