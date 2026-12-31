<script setup lang="ts">
import { useT } from '../i18n-context'

/** Asks once before a note is deleted: links to it will dangle. */
defineProps<{ title: string }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const t = useT()
</script>

<template>
  <div class="mb-5 rounded-lg border border-erreur-bordure bg-erreur-fond p-4">
    <p class="text-sm text-erreur">
      {{ t('noteView.deleteNote', { titre: title }) }}
    </p>
    <p class="mt-1 text-xs text-erreur">
      {{ t('noteView.danglingWarning') }}
    </p>
    <div class="mt-3 flex gap-2">
      <button
        type="button"
        class="rounded-md bg-erreur-plein px-3 py-1.5 text-sm font-medium text-sur-plein hover:opacity-90"
        @click="emit('confirm')"
      >
        {{ t('noteView.delete') }}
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
