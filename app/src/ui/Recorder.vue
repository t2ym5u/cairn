<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { AudioPort, EtatCapture, Peripherique } from '../ports'

const props = defineProps<{ audio: AudioPort }>()
const emit = defineEmits<{ termine: [chemin: string] }>()

const ouvert = ref(false)
const peripheriques = ref<Peripherique[]>([])
const choisis = ref<string[]>([])
const etat = ref<EtatCapture>({ enCours: false, duree: 0, niveau: 0 })
const erreur = ref<string>()
let pouls: ReturnType<typeof setInterval> | undefined

async function ouvrir() {
  ouvert.value = true
  erreur.value = undefined
  try {
    peripheriques.value = await props.audio.peripheriques()
    // Par défaut : le micro et, s'il existe, le périphérique qui porte le son
    // système — c'est la combinaison qui capte une visio en entier.
    const systeme = peripheriques.value.find((p) => p.sonSysteme)
    const micro = peripheriques.value.find((p) => !p.sonSysteme)
    choisis.value = [micro?.id, systeme?.id].filter((x): x is string => !!x)
  } catch (e) {
    erreur.value = e instanceof Error ? e.message : String(e)
  }
}

async function demarrer() {
  erreur.value = undefined
  try {
    await props.audio.demarrer(choisis.value)
    pouls = setInterval(() => (etat.value = props.audio.etat()), 100)
  } catch (e) {
    erreur.value = e instanceof Error ? e.message : String(e)
  }
}

async function arreter() {
  clearInterval(pouls)
  try {
    const chemin = await props.audio.arreter()
    etat.value = { enCours: false, duree: 0, niveau: 0 }
    ouvert.value = false
    emit('termine', chemin)
  } catch (e) {
    erreur.value = e instanceof Error ? e.message : String(e)
    etat.value = { enCours: false, duree: 0, niveau: 0 }
  }
}

const basculer = (id: string) => {
  choisis.value = choisis.value.includes(id)
    ? choisis.value.filter((x) => x !== id)
    : [...choisis.value, id]
}

const mmss = (s: number): string =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

onBeforeUnmount(() => clearInterval(pouls))
</script>

<template>
  <div class="relative">
    <button
      class="flex items-center gap-1.5 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      :class="etat.enCours ? 'border-erreur-bordure text-erreur' : ''"
      @click="etat.enCours ? arreter() : ouvert ? (ouvert = false) : ouvrir()"
    >
      <span
        class="inline-block h-2 w-2 rounded-full"
        :class="etat.enCours ? 'animate-pulse bg-erreur-plein' : 'bg-faible'"
      />
      {{ etat.enCours ? `Arrêter ${mmss(etat.duree)}` : 'Enregistrer' }}
    </button>

    <div
      v-if="ouvert && !etat.enCours"
      class="absolute right-0 z-20 mt-1 w-80 rounded-lg border border-bordure bg-surface p-3 shadow-lg"
    >
      <p class="mb-2 text-xs text-doux">
        Sélectionne le micro et, pour capter une visio, le périphérique qui porte
        le son système (BlackHole).
      </p>

      <p v-if="erreur" class="mb-2 text-xs text-alerte">{{ erreur }}</p>
      <p v-if="!peripheriques.length" class="text-xs text-doux">
        Aucune entrée audio détectée.
      </p>

      <label
        v-for="p in peripheriques"
        :key="p.id"
        class="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-survol"
      >
        <input
          type="checkbox"
          :checked="choisis.includes(p.id)"
          @change="basculer(p.id)"
        />
        <span class="min-w-0 flex-1 truncate">{{ p.nom }}</span>
        <span
          v-if="p.sonSysteme"
          class="shrink-0 rounded bg-actif px-1.5 py-0.5 text-xs text-doux"
        >son système</span>
      </label>

      <button
        class="mt-3 w-full rounded-md bg-erreur-plein px-3 py-1.5 text-sm font-medium text-sur-plein hover:opacity-90 disabled:opacity-50"
        :disabled="!choisis.length"
        @click="demarrer"
      >Démarrer l'enregistrement</button>
    </div>

    <div
      v-if="etat.enCours"
      class="absolute right-0 z-20 mt-1 w-40 rounded-lg border border-bordure bg-surface p-2 shadow-lg"
    >
      <div class="h-1.5 overflow-hidden rounded-full" :style="{ background: 'var(--viz-piste)' }">
        <div
          class="h-full rounded-r-[4px] transition-[width] duration-75"
          :style="{ width: `${etat.niveau * 100}%`, background: 'var(--viz-serie-1)' }"
        />
      </div>
      <p class="mt-1 text-center text-xs text-doux">niveau d'entrée</p>
    </div>
  </div>
</template>
