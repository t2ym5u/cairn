<script setup lang="ts">
import { computed, ref } from 'vue'
import { normaliserTag } from '../domain/champs'

const props = defineProps<{ valeur: string[]; connus: string[] }>()
const emit = defineEmits<{ maj: [tags: string[]] }>()

const saisie = ref('')

const suggestions = computed(() => {
  const q = normaliserTag(saisie.value)
  if (!q) return []
  return props.connus
    .filter((t) => t.includes(q) && !props.valeur.includes(t))
    .slice(0, 6)
})

function ajouter(brut: string) {
  const t = normaliserTag(brut)
  // Le doublon n'est pas une erreur : on l'ignore silencieusement.
  if (t && !props.valeur.includes(t)) emit('maj', [...props.valeur, t])
  saisie.value = ''
}

const retirer = (t: string) => emit('maj', props.valeur.filter((x) => x !== t))

/** Retour arrière sur un champ vide retire le dernier tag — raccourci usuel. */
function surRetour() {
  if (!saisie.value && props.valeur.length) emit('maj', props.valeur.slice(0, -1))
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-1">
    <span
      v-for="t in valeur"
      :key="t"
      class="group inline-flex items-center gap-1 rounded bg-survol px-1.5 py-0.5 text-xs"
    >
      {{ t }}
      <button
        class="text-faible hover:text-texte"
        title="Retirer"
        @click="retirer(t)"
      >✕</button>
    </span>

    <div class="relative min-w-24 flex-1">
      <input
        v-model="saisie"
        type="text"
        placeholder="+ tag"
        class="w-full bg-transparent py-0.5 text-xs outline-none placeholder:text-faible"
        @keydown.enter.prevent="ajouter(saisie)"
        @keydown.delete="surRetour"
        @keydown.esc="saisie = ''"
      />
      <ul
        v-if="suggestions.length"
        class="absolute z-30 mt-1 w-40 rounded-md border border-bordure bg-surface py-1 shadow-lg"
      >
        <li v-for="s in suggestions" :key="s">
          <button
            class="block w-full px-2 py-1 text-left text-xs hover:bg-survol"
            @click="ajouter(s)"
          >{{ s }}</button>
        </li>
      </ul>
    </div>
  </div>
</template>
