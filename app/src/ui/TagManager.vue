<script setup lang="ts">
import { computed, ref } from 'vue'
import { inventaireTags, normaliserTag } from '../domain/fields'
import type { Entity } from '../domain/types'

const props = defineProps<{ entites: Entity[] }>()
const emit = defineEmits<{ renommer: [depuis: string, vers: string] }>()

const ouvert = ref(false)
const edite = ref<string>()
const saisie = ref('')

const tags = computed(() => inventaireTags(props.entites))

/** Renommer vers un tag existant fusionne les deux : c'est le même geste. */
const fusionne = computed(() => {
  const cible = normaliserTag(saisie.value)
  return !!cible && cible !== edite.value && tags.value.some((t) => t.tag === cible)
})

function commencer(tag: string) {
  edite.value = tag
  saisie.value = tag
}

function valider() {
  const cible = normaliserTag(saisie.value)
  if (!edite.value || cible === edite.value) {
    edite.value = undefined
    return
  }
  emit('renommer', edite.value, cible)
  edite.value = undefined
}

function supprimer(tag: string) {
  emit('renommer', tag, '')
  edite.value = undefined
}
</script>

<template>
  <div class="relative">
    <button
      class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      title="Unifier les tags du coffre"
      @click="ouvert = !ouvert"
    >Tags</button>

    <div
      v-if="ouvert"
      class="absolute right-0 z-20 mt-1 max-h-96 w-80 overflow-y-auto rounded-lg border border-bordure bg-surface p-3 shadow-lg"
    >
      <p class="mb-2 text-xs text-doux">
        Renommer vers un tag existant les fusionne. Toutes les notes concernées
        sont réécrites.
      </p>

      <p v-if="!tags.length" class="text-sm text-doux">Aucun tag dans le coffre.</p>

      <div v-for="t in tags" :key="t.tag" class="border-b border-douce py-1 last:border-0">
        <div v-if="edite === t.tag" class="flex items-center gap-1">
          <input
            v-model="saisie"
            type="text"
            class="min-w-0 flex-1 rounded border border-forte bg-transparent px-1.5 py-1 text-sm outline-none focus:border-focus"
            @keydown.enter="valider"
            @keydown.esc="edite = undefined"
          />
          <button
            class="rounded px-1.5 py-1 text-xs hover:bg-survol"
            @click="valider"
          >{{ fusionne ? 'Fusionner' : 'Renommer' }}</button>
          <button
            class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
            title="Retirer ce tag de toutes les notes"
            @click="supprimer(t.tag)"
          >Supprimer</button>
        </div>

        <button
          v-else
          class="flex w-full items-baseline gap-2 rounded px-1 py-1 text-left hover:bg-survol"
          @click="commencer(t.tag)"
        >
          <span class="min-w-0 flex-1 truncate text-sm">{{ t.tag }}</span>
          <span class="shrink-0 text-xs tabular-nums text-faible">{{ t.nombre }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
