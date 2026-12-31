<script setup lang="ts">
import type { Entity } from '../../domain/types'
import { useT } from '../i18n-context'

/**
 * The notes that link here. Their place is the right-hand panel; the note
 * shows them only when that panel is folded.
 */
defineProps<{ backlinks: Entity[]; error?: string }>()
const emit = defineEmits<{ choose: [id: string] }>()
const t = useT()
</script>

<template>
  <section class="mt-8 border-t border-bordure pt-4">
    <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-doux">
      {{ t('noteView.backlinks') }}
    </h2>
    <p v-if="error" class="text-sm text-alerte">
      {{ error }}
    </p>
    <p v-else-if="!backlinks.length" class="text-sm text-doux">
      {{ t('noteView.noBacklinks') }}
    </p>
    <ul v-else class="space-y-1">
      <li v-for="r in backlinks" :key="r.id">
        <button
          type="button"
          class="text-sm text-lien underline underline-offset-2"
          @click="emit('choose', r.id)"
        >
          {{ r.title }}
        </button>
      </li>
    </ul>
  </section>
</template>
