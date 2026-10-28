<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { computed } from 'vue'
import { LABEL } from '../domain/creation'
import { noteTemplates, type Template } from '../domain/templates'
import { TYPES, type EntityType } from '../domain/types'
import { useDismiss } from './dismiss'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ folders: string[]; templates: Template[] }>()
const emit = defineEmits<{
  create: [type: EntityType, title: string, folder?: string, template?: string]
}>()

const isOpen = ref(false)
const type = ref<EntityType>('note')
const title = ref('')
const folder = ref('')
const template = ref('')
const field = ref<HTMLInputElement>()
const host = ref<HTMLElement>()
useDismiss(host, isOpen, () => (isOpen.value = false))

const availableOnes = computed(() => noteTemplates(props.templates, type.value))

async function open() {
  isOpen.value = true
  title.value = ''
  folder.value = ''
  template.value = ''
  await nextTick()
  field.value?.focus()
}

function commit() {
  const t = title.value.trim()
  if (!t) return
  emit(
    'create',
    type.value,
    t,
    folder.value.trim() || undefined,
    template.value || undefined,
  )
  isOpen.value = false
}
</script>

<template>
  <div ref="host" class="relative">
    <button
      type="button"
      class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      :title="t('newNote.newNote')"
      @click="isOpen ? (isOpen = false) : open()"
    >
      {{ t('newNote.new') }}
    </button>

    <div
      v-if="isOpen"
      class="absolute right-0 z-20 mt-1 w-72 rounded-lg border border-bordure bg-surface p-3 shadow-lg"
    >
      <div class="mb-2 flex flex-wrap gap-1">
        <button
          v-for="ty in TYPES"
          :key="ty"
          type="button"
          class="rounded px-2 py-0.5 text-xs"
          :class="
            type === ty ? 'bg-inverse text-sur-inverse' : 'bg-survol hover:bg-actif'
          "
          @click="type = ty"
        >
          {{ t(LABEL[ty]) }}
        </button>
      </div>

      <input
        ref="field"
        v-model="title"
        type="text"
        :placeholder="t('newNote.title')"
        class="w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
        @keydown.enter="commit"
        @keydown.esc="isOpen = false"
      >

      <input
        v-model="folder"
        type="text"
        list="dossiers-coffre"
        :placeholder="t('newNote.folder', { folder: `${type}s` })"
        class="mt-2 w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
        @keydown.enter="commit"
        @keydown.esc="isOpen = false"
      >
      <datalist id="dossiers-coffre">
        <option v-for="d in folders" :key="d" :value="d" />
      </datalist>

      <select
        v-if="availableOnes.length"
        v-model="template"
        class="mt-2 w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none focus:border-focus"
      >
        <option value="">{{ t('newNote.noTemplate') }}</option>
        <option v-for="m in availableOnes" :key="m.id" :value="m.id">{{ m.name }}</option>
      </select>

      <p class="mt-1.5 text-xs text-doux">
        {{ t('newNote.hint') }}
      </p>

      <button
        type="button"
        class="mt-2 w-full rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
        :disabled="!title.trim()"
        @click="commit"
      >
        {{ t('newNote.create') }}
      </button>
    </div>
  </div>
</template>
