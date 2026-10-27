<script setup lang="ts">
import { computed, ref } from 'vue'
import { inventaireTags, normaliserTag } from '../domain/fields'
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entities: Entity[] }>()
const emit = defineEmits<{ rename: [depuis: string, vers: string] }>()

const ouvert = ref(false)
const edite = ref<string>()
const saisie = ref('')

const tags = computed(() => inventaireTags(props.entities))

/** Renaming onto an existing tag merges them: it is the same gesture. */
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
  emit('rename', edite.value, cible)
  edite.value = undefined
}

function remove(tag: string) {
  emit('rename', tag, '')
  edite.value = undefined
}
</script>

<template>
  <div class="relative">
    <button
      class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      :title="t('tagManager.unifierLesTagsDuCoffre')"
      @click="ouvert = !ouvert"
    >
      {{ t('tagManager.tags') }}
    </button>

    <div
      v-if="ouvert"
      class="absolute right-0 z-20 mt-1 max-h-96 w-80 overflow-y-auto rounded-lg border border-bordure bg-surface p-3 shadow-lg"
    >
      <p class="mb-2 text-xs text-doux">
        {{ t('tagManager.renommerVersUnTagExistant') }}
      </p>

      <p v-if="!tags.length" class="text-sm text-doux">
        {{ t('tagManager.aucunTagDansLeCoffre') }}
      </p>

      <div
        v-for="e in tags"
        :key="e.tag"
        class="border-b border-douce py-1 last:border-0"
      >
        <div v-if="edite === e.tag" class="flex items-center gap-1">
          <input
            v-model="saisie"
            type="text"
            class="min-w-0 flex-1 rounded border border-forte bg-transparent px-1.5 py-1 text-sm outline-none focus:border-focus"
            @keydown.enter="valider"
            @keydown.esc="edite = undefined"
          />
          <button class="rounded px-1.5 py-1 text-xs hover:bg-survol" @click="valider">
            {{ fusionne ? 'Fusionner' : 'Renommer' }}
          </button>
          <button
            class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
            :title="t('tagManager.retirerCeTagDeToutes')"
            @click="remove(e.tag)"
          >
            {{ t('tagManager.supprimer') }}
          </button>
        </div>

        <button
          v-else
          class="flex w-full items-baseline gap-2 rounded px-1 py-1 text-left hover:bg-survol"
          @click="commencer(e.tag)"
        >
          <span class="min-w-0 flex-1 truncate text-sm">{{ e.tag }}</span>
          <span class="shrink-0 text-xs tabular-nums text-faible">{{ e.nombre }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
