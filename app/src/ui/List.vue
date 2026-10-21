<script setup lang="ts">
import type { Entity } from '../domain/types'

defineProps<{ title: string; entites: Entity[]; vide: string }>()
const emit = defineEmits<{ choisir: [id: string] }>()
</script>

<template>
  <section
    class="rounded-lg border border-bordure bg-surface"
  >
    <h2 class="border-b border-bordure px-4 py-2 text-sm font-semibold">
      {{ title }}
      <span class="ml-1 font-normal tabular-nums text-faible">{{ entites.length }}</span>
    </h2>
    <p v-if="!entites.length" class="px-4 py-3 text-sm text-doux">{{ vide }}</p>
    <ul v-else class="divide-y divide-douce">
      <li v-for="e in entites" :key="e.id">
        <button
          class="block w-full px-4 py-2 text-left hover:bg-survol"
          @click="emit('choisir', e.id)"
        >
          <span class="block text-sm">{{ e.title }}</span>
          <span class="block font-mono text-xs text-faible">{{ e.id }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>
