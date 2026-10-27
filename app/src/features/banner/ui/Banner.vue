<script setup lang="ts">
/**
 * The note's one line about itself.
 *
 * Renders nothing when the note has nothing to say — which is most of the
 * time, and is the whole design. A strip that is always there stops being
 * read, and an unread strip is worse than none: it occupies the place where a
 * real warning would have gone.
 */
import { computed } from 'vue'
import type { Entity } from '../../../domain/types'
import { useT } from '../../../ui/i18n-context'
import { banner, type Tone } from '../domain/banner'

const props = defineProps<{ entity: Entity; entities: Entity[] }>()

const t = useT()

const mentions = computed(() => banner(props.entity, { entities: props.entities }))

const COULEUR: Record<Tone, string> = {
  alerte: 'text-alerte',
  information: 'text-doux',
  calme: 'text-faible',
}
</script>

<template>
  <p
    v-if="mentions.length"
    class="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs"
  >
    <span v-for="(m, i) in mentions" :key="i" :class="COULEUR[m.ton]">
      {{ t(m.cle, m.params) }}
    </span>
  </p>
</template>
