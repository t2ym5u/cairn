<script setup lang="ts">
import { computed, ref } from 'vue'
import { normaliseTag } from '../domain/fields'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ value: string[]; connus: string[] }>()
const emit = defineEmits<{ update: [tags: string[]] }>()

const typed = ref('')

const suggestions = computed(() => {
  const q = normaliseTag(typed.value)
  if (!q) return []
  return props.connus.filter((t) => t.includes(q) && !props.value.includes(t)).slice(0, 6)
})

function add(raw: string) {
  const t = normaliseTag(raw)
  // A duplicate is not an error: it is silently ignored.
  if (t && !props.value.includes(t)) emit('update', [...props.value, t])
  typed.value = ''
}

const without = (t: string) =>
  emit(
    'update',
    props.value.filter((x) => x !== t),
  )

/** Backspace on an empty field removes the last tag — the usual shortcut. */
function onEnter() {
  if (!typed.value && props.value.length) emit('update', props.value.slice(0, -1))
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-1">
    <span
      v-for="tag in value"
      :key="tag"
      class="group inline-flex items-center gap-1 rounded bg-survol px-1.5 py-0.5 text-xs"
    >
      {{ tag }}
      <button
        type="button"
        class="text-faible hover:text-texte"
        :title="t('tags.remove')"
        @click="without(tag)"
      >
        ✕
      </button>
    </span>

    <div class="relative min-w-24 flex-1">
      <input
        v-model="typed"
        type="text"
        :placeholder="t('tags.tag')"
        class="w-full bg-transparent py-0.5 text-xs outline-none placeholder:text-faible"
        @keydown.enter.prevent="add(typed)"
        @keydown.delete="onEnter"
        @keydown.esc="typed = ''"
      >
      <ul
        v-if="suggestions.length"
        class="absolute z-30 mt-1 w-40 rounded-md border border-bordure bg-surface py-1 shadow-lg"
      >
        <li v-for="s in suggestions" :key="s">
          <button
            type="button"
            class="block w-full px-2 py-1 text-left text-xs hover:bg-survol"
            @click="add(s)"
          >
            {{ s }}
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
