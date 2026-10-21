<script setup lang="ts">
import { computed } from 'vue'
import { inventaireContextes } from '../domain/champs'
import type { Entity } from '../domain/types'

const props = defineProps<{ entites: Entity[]; actif: string }>()
const emit = defineEmits<{ changer: [context: string] }>()

const contextes = computed(() => inventaireContextes(props.entites))

const sansContexte = computed(() => props.entites.filter((e) => !e.context).length)
</script>

<template>
  <select
    v-if="contextes.length"
    class="shrink-0 rounded-md border border-forte bg-transparent px-2 py-1 text-xs outline-none focus:border-focus"
    :value="actif"
    title="Filtrer sur un contexte de travail"
    @change="emit('changer', ($event.target as HTMLSelectElement).value)"
  >
    <option value="">Tous contextes ({{ entites.length }})</option>
    <option v-for="c in contextes" :key="c.contexte" :value="c.contexte">
      {{ c.context }} ({{ c.nombre }})
    </option>
    <option v-if="sansContexte" value="__sans">Sans context ({{ sansContexte }})</option>
  </select>
</template>
