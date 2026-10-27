<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { nouvelleEntite } from '../../../domain/creation'
import type { Platform } from '../../../ports'
import { useT } from '../../../ui/i18n-context'
import { messageDe } from '../../../domain/errors'

const t = useT()

const props = defineProps<{ platform: Platform; close: () => void }>()

/** Capture folder: deliberately set apart, to be sorted later. */
const DOSSIER = 'inbox'

const text = ref('')
const field = ref<HTMLTextAreaElement>()
const error = ref<string>()
const busy = ref(false)

onMounted(async () => {
  await nextTick()
  field.value?.focus()
})

/** The title is the first line; the rest becomes the body. */
async function capturer() {
  const raw = text.value.trim()
  if (!raw || busy.value) return
  busy.value = true
  error.value = undefined
  try {
    const [premiere, ...reste] = raw.split('\n')
    const existants = (await props.platform.vault.lister()).map((e) => e.id)
    const base = nouvelleEntite('note', premiere.trim(), existants, DOSSIER)
    const corps = reste.join('\n').trim()
    const ecrite = await props.platform.vault.write({
      ...base,
      content: corps ? `${corps}\n` : '',
      tags: ['capture'],
    })
    await props.platform.index.majEntite(ecrite)
    text.value = ''
    props.close()
  } catch (e) {
    error.value = messageDe(e, t)
  } finally {
    busy.value = false
  }
}

function surTouche(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    text.value = ''
    props.close()
  } else if (e.key === 'Enter' && !e.shiftKey) {
    // Enter captures, Shift+Enter breaks the line: capturing must be faster
    // than formatting.
    e.preventDefault()
    void capturer()
  }
}
</script>

<template>
  <div class="flex h-full flex-col bg-surface p-3">
    <textarea
      ref="champ"
      v-model="text"
      rows="3"
      :placeholder="t('quickCapture.jeterUneNoteEntreePour')"
      class="flex-1 resize-none rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
      @keydown="surTouche"
    />

    <div class="mt-2 flex items-center gap-2">
      <span class="text-xs text-faible">
        {{ error ? '' : `Rangé dans ${DOSSIER}/ et marqué « capture »` }}
      </span>
      <span v-if="error" class="min-w-0 flex-1 truncate text-xs text-erreur">{{
        error
      }}</span>
      <button
        class="ml-auto rounded-md bg-inverse px-3 py-1 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
        :disabled="!text.trim() || busy"
        @click="capturer"
      >
        {{ t('quickCapture.capturer') }}
      </button>
    </div>
  </div>
</template>
