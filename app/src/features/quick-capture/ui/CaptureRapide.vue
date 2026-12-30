<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { messageOf, type Platform } from '../../api'
import { useT } from '../../ui-api'
import { CAPTURE_FOLDER, captureNote } from '../domain/capture'

const t = useT()

const props = defineProps<{ platform: Platform; close: () => void }>()

const text = ref('')
const field = ref<HTMLTextAreaElement>()
const error = ref<string>()
const busy = ref(false)

onMounted(async () => {
  await nextTick()
  field.value?.focus()
})

async function capture() {
  const raw = text.value.trim()
  if (!raw || busy.value) return
  busy.value = true
  error.value = undefined
  try {
    const existing = (await props.platform.vault.lister()).map((e) => e.id)
    const note = captureNote(raw, existing)
    if (!note) return
    const written = await props.platform.vault.write(note)
    await props.platform.index.majEntite(written)
    text.value = ''
    props.close()
  } catch (e) {
    error.value = messageOf(e, t)
  } finally {
    busy.value = false
  }
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    text.value = ''
    props.close()
  } else if (e.key === 'Enter' && !e.shiftKey) {
    // Enter captures, Shift+Enter breaks the line: capturing must be faster
    // than formatting.
    e.preventDefault()
    void capture()
  }
}
</script>

<template>
  <div class="flex h-full flex-col bg-surface p-3">
    <textarea
      ref="field"
      v-model="text"
      rows="3"
      :placeholder="t('quickCapture.placeholder')"
      class="flex-1 resize-none rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
      @keydown="onKey"
    />

    <div class="mt-2 flex items-center gap-2">
      <span class="text-xs text-faible">
        {{ error ? '' : t('quickCapture.filed', { folder: CAPTURE_FOLDER }) }}
      </span>
      <span v-if="error" class="min-w-0 flex-1 truncate text-xs text-erreur">{{
        error
      }}</span>
      <button
        type="button"
        class="ml-auto rounded-md bg-inverse px-3 py-1 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
        :disabled="!text.trim() || busy"
        @click="capture"
      >
        {{ t('quickCapture.capture') }}
      </button>
    </div>
  </div>
</template>
