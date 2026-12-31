<script setup lang="ts">
import { ref } from 'vue'
import type { Entity } from '../../domain/types'
import { useT } from '../i18n-context'

/** Renames a note, or moves it to another folder, or both. */
const props = defineProps<{ entity: Entity }>()
const emit = defineEmits<{
  apply: [title: string, folder?: string]
  cancel: []
}>()

const t = useT()
const newTitle = ref(props.entity.title)
const newFolder = ref(props.entity.id.split('/').slice(0, -1).join('/'))

function commit() {
  const title = newTitle.value.trim()
  if (!title) return
  emit('apply', title, newFolder.value.trim() || undefined)
}
</script>

<template>
  <div class="mb-5 rounded-lg border border-bordure bg-surface p-4">
    <p class="mb-2 text-sm font-medium">{{ t('noteView.renameOrMove') }}</p>
    <label for="noteView-title" class="mb-1 block text-xs text-doux">{{
      t('noteView.title')
    }}</label>
    <input
      id="noteView-title"
      v-model="newTitle"
      type="text"
      class="mb-2 w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none focus:border-focus"
      @keydown.enter="commit"
      @keydown.esc="emit('cancel')"
    >
    <label for="noteView-folder" class="mb-1 block text-xs text-doux">{{
      t('noteView.folder')
    }}</label>
    <input
      id="noteView-folder"
      v-model="newFolder"
      type="text"
      class="w-full rounded-md border border-forte bg-transparent px-2 py-1.5 font-mono text-xs outline-none focus:border-focus"
      @keydown.enter="commit"
      @keydown.esc="emit('cancel')"
    >
    <p class="mt-1.5 text-xs text-doux">
      {{ t('noteView.renameWarning') }}
    </p>
    <div class="mt-3 flex gap-2">
      <button
        type="button"
        class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
        :disabled="!newTitle.trim()"
        @click="commit"
      >
        {{ t('noteView.apply') }}
      </button>
      <button
        type="button"
        class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
        @click="emit('cancel')"
      >
        {{ t('noteView.cancel') }}
      </button>
    </div>
  </div>
</template>
