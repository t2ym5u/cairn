<script setup lang="ts">
import { computed } from 'vue'
import { inventaireDomaines } from '../domain/champs'
import type { Entity } from '../domain/types'

const props = defineProps<{ entites: Entity[]; actif: string }>()
const emit = defineEmits<{ changer: [context: string] }>()

const domaines = computed(() => inventaireDomaines(props.entites))

const sansDomaine = computed(() => props.entites.filter((e) => !e.area).length)
</script>

<template>
  <select
    v-if="domaines.length"
    class="shrink-0 rounded-md border border-forte bg-transparent px-2 py-1 text-xs outline-none focus:border-focus"
    :value="actif"
    title="Filtrer sur un domaine de travail"
    @change="emit('changer', ($event.target as HTMLSelectElement).value)"
  >
    <option value="">Tous domaines ({{ entites.length }})</option>
    <option v-for="d in domaines" :key="d.area" :value="d.area">
      {{ d.area }} ({{ d.nombre }})
    </option>
    <option v-if="sansDomaine" value="__sans">Sans domaine ({{ sansDomaine }})</option>
  </select>
</template>
