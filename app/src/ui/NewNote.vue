<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { computed } from 'vue'
import { LIBELLE } from '../domain/creation'
import { noteTemplates, type Template } from '../domain/templates'
import { TYPES, type EntityType } from '../domain/types'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ folders: string[]; templates: Template[] }>()
const emit = defineEmits<{
  create: [type: EntityType, title: string, folder?: string, template?: string]
}>()

const ouvert = ref(false)
const type = ref<EntityType>('note')
const title = ref('')
const folder = ref('')
const template = ref('')
const field = ref<HTMLInputElement>()

const disponibles = computed(() => noteTemplates(props.templates, type.value))

async function open() {
  ouvert.value = true
  title.value = ''
  folder.value = ''
  template.value = ''
  await nextTick()
  field.value?.focus()
}

function valider() {
  const t = title.value.trim()
  if (!t) return
  emit(
    'create',
    type.value,
    t,
    folder.value.trim() || undefined,
    template.value || undefined,
  )
  ouvert.value = false
}
</script>

<template>
  <div class="relative">
    <button
      class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      :title="t('newNote.nouvelleNote')"
      @click="ouvert ? (ouvert = false) : open()"
    >
      {{ t('newNote.nouvelle') }}
    </button>

    <div
      v-if="ouvert"
      class="absolute right-0 z-20 mt-1 w-72 rounded-lg border border-bordure bg-surface p-3 shadow-lg"
    >
      <div class="mb-2 flex flex-wrap gap-1">
        <button
          v-for="ty in TYPES"
          :key="ty"
          class="rounded px-2 py-0.5 text-xs"
          :class="
            type === ty ? 'bg-inverse text-sur-inverse' : 'bg-survol hover:bg-actif'
          "
          @click="type = ty"
        >
          {{ t(LIBELLE[ty]) }}
        </button>
      </div>

      <input
        ref="champ"
        v-model="title"
        type="text"
        :placeholder="t('newNote.titre')"
        class="w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
        @keydown.enter="valider"
        @keydown.esc="ouvert = false"
      />

      <input
        v-model="folder"
        type="text"
        list="dossiers-coffre"
        :placeholder="`Dossier — vide : ${type}s/`"
        class="mt-2 w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
        @keydown.enter="valider"
        @keydown.esc="ouvert = false"
      />
      <datalist id="dossiers-coffre">
        <option v-for="d in folders" :key="d" :value="d" />
      </datalist>

      <select
        v-if="disponibles.length"
        v-model="template"
        class="mt-2 w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none focus:border-focus"
      >
        <option value="">{{ t('newNote.sansModele') }}</option>
        <option v-for="m in disponibles" :key="m.id" :value="m.id">{{ m.name }}</option>
      </select>

      <p class="mt-1.5 text-xs text-doux">
        {{ t('newNote.champsObligatoiresPreRemplisUn') }}
      </p>

      <button
        class="mt-2 w-full rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
        :disabled="!title.trim()"
        @click="valider"
      >
        {{ t('newNote.creer') }}
      </button>
    </div>
  </div>
</template>
