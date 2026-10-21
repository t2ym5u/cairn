<script setup lang="ts">
import type { Entity } from '../domain/types'

defineProps<{ onglets: Entity[]; actif?: string }>()
const emit = defineEmits<{ activer: [id: string]; fermer: [id: string] }>()
</script>

<template>
  <div
    v-if="onglets.length"
    class="flex shrink-0 items-stretch overflow-x-auto border-b border-bordure"
  >
    <div
      v-for="o in onglets"
      :key="o.id"
      class="group flex max-w-52 shrink-0 items-center gap-1 border-r border-bordure"
      :class="
 o.id === actif
 ? 'bg-surface'
          : 'bg-survol hover:bg-survol'
      "
    >
      <button
        class="min-w-0 flex-1 truncate py-1.5 pl-3 text-left text-sm"
        :title="o.id"
        @click="emit('activer', o.id)"
      >{{ o.title }}</button>
      <button
        class="mr-1.5 rounded px-1 text-xs text-faible opacity-0 hover:bg-actif hover:text-texte focus:opacity-100 group-hover:opacity-100"
        :class="o.id === actif ? 'opacity-100' : ''"
        title="Fermer"
        @click.stop="emit('fermer', o.id)"
      >✕</button>
    </div>
  </div>
</template>
