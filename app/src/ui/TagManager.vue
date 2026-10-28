<script setup lang="ts">
import { computed, ref } from 'vue'
import { tagInventory, normaliseTag } from '../domain/fields'
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'

const t = useT()

/**
 * Two shapes, one body.
 *
 * `inline` renders the panel as a section of the Entretien page instead of a
 * popover hanging off a toolbar button. Renaming, merging and deleting across
 * the whole vault is curation — the same register as archiving dormant notes
 * — not something one reaches for while writing a note, and the toolbar it
 * used to sit in had run out of room.
 */
const props = defineProps<{ entities: Entity[]; inline?: boolean }>()
const emit = defineEmits<{ rename: [depuis: string, vers: string] }>()

const isOpen = ref(false)
const edited = ref<string>()
const typed = ref('')

const tags = computed(() => tagInventory(props.entities))

/** Renaming onto an existing tag merges them: it is the same gesture. */
const merged = computed(() => {
  const target = normaliseTag(typed.value)
  return !!target && target !== edited.value && tags.value.some((t) => t.tag === target)
})

function start(tag: string) {
  edited.value = tag
  typed.value = tag
}

function commit() {
  const target = normaliseTag(typed.value)
  if (!edited.value || target === edited.value) {
    edited.value = undefined
    return
  }
  emit('rename', edited.value, target)
  edited.value = undefined
}

function remove(tag: string) {
  emit('rename', tag, '')
  edited.value = undefined
}
</script>

<template>
  <section :class="inline ? 'mb-6 rounded-lg border border-bordure p-4' : 'relative'">
    <h2 v-if="inline" class="mb-1 text-sm font-medium">{{ t('tagManager.tags') }}</h2>

    <button
      type="button"
      v-else
      class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      :title="t('tagManager.subtitle')"
      @click="isOpen = !isOpen"
    >
      {{ t('tagManager.tags') }}
    </button>

    <div
      v-if="inline || isOpen"
      :class="
        inline
          ? ''
          : 'absolute right-0 z-20 mt-1 max-h-96 w-80 overflow-y-auto rounded-lg border border-bordure bg-surface p-3 shadow-lg'
      "
    >
      <p class="mb-2 text-xs text-doux">
        {{ t('tagManager.mergeWarning') }}
      </p>

      <p v-if="!tags.length" class="text-sm text-doux">
        {{ t('tagManager.empty') }}
      </p>

      <div
        v-for="e in tags"
        :key="e.tag"
        class="border-b border-douce py-1 last:border-0"
      >
        <div v-if="edited === e.tag" class="flex items-center gap-1">
          <input
            v-model="typed"
            type="text"
            class="min-w-0 flex-1 rounded border border-forte bg-transparent px-1.5 py-1 text-sm outline-none focus:border-focus"
            @keydown.enter="commit"
            @keydown.esc="edited = undefined"
          >
          <button
            type="button"
            class="rounded px-1.5 py-1 text-xs hover:bg-survol"
            @click="commit"
          >
            {{ merged ? t('tagManager.merge') : t('tagManager.rename') }}
          </button>
          <button
            type="button"
            class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
            :title="t('tagManager.removeFromAll')"
            @click="remove(e.tag)"
          >
            {{ t('tagManager.delete') }}
          </button>
        </div>

        <button
          type="button"
          v-else
          class="flex w-full items-baseline gap-2 rounded px-1 py-1 text-left hover:bg-survol"
          @click="start(e.tag)"
        >
          <span class="min-w-0 flex-1 truncate text-sm">{{ e.tag }}</span>
          <span class="shrink-0 text-xs tabular-nums text-faible">{{ e.nombre }}</span>
        </button>
      </div>
    </div>
  </section>
</template>
