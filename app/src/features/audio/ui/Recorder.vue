<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { AudioPort, CaptureState, Device } from '../../../ports'
import { useT } from '../../../ui/i18n-context'

const t = useT()

const props = defineProps<{ audio: AudioPort }>()
const emit = defineEmits<{ finished: [path: string] }>()

const ouvert = ref(false)
const peripheriques = ref<Device[]>([])
const chosen = ref<string[]>([])
const etat = ref<CaptureState>({ enCours: false, duration: 0, level: 0 })
const error = ref<string>()
let pouls: ReturnType<typeof setInterval> | undefined

async function open() {
  ouvert.value = true
  error.value = undefined
  try {
    peripheriques.value = await props.audio.peripheriques()
    // By default: the microphone and, if present, the device carrying system
    // audio — that is the combination which catches a call whole.
    const systeme = peripheriques.value.find((p) => p.sonSysteme)
    const micro = peripheriques.value.find((p) => !p.sonSysteme)
    chosen.value = [micro?.id, systeme?.id].filter((x): x is string => !!x)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
}

async function demarrer() {
  error.value = undefined
  try {
    await props.audio.demarrer(chosen.value)
    pouls = setInterval(() => (etat.value = props.audio.etat()), 100)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
}

async function arreter() {
  clearInterval(pouls)
  try {
    const path = await props.audio.arreter()
    etat.value = { enCours: false, duration: 0, level: 0 }
    ouvert.value = false
    emit('finished', path)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    etat.value = { enCours: false, duration: 0, level: 0 }
  }
}

const toggle = (id: string) => {
  chosen.value = chosen.value.includes(id)
    ? chosen.value.filter((x) => x !== id)
    : [...chosen.value, id]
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
      @click="etat.enCours ? arreter() : ouvert ? (ouvert = false) : open()"
    >
      <span
        class="inline-block h-2 w-2 rounded-full"
        :class="etat.enCours ? 'animate-pulse bg-erreur-plein' : 'bg-faible'"
      />
      {{ etat.enCours ? `Arrêter ${mmss(etat.duration)}` : 'Enregistrer' }}
    </button>

    <div
      v-if="ouvert && !etat.enCours"
      class="absolute right-0 z-20 mt-1 w-80 rounded-lg border border-bordure bg-surface p-3 shadow-lg"
    >
      <p class="mb-2 text-xs text-doux">
        {{ t('audio.selectionneLeMicroEtPour') }}
      </p>

      <p v-if="error" class="mb-2 text-xs text-alerte">{{ error }}</p>
      <p v-if="!peripheriques.length" class="text-xs text-doux">
        {{ t('audio.aucuneEntreeAudioDetectee') }}
      </p>

      <label
        v-for="p in peripheriques"
        :key="p.id"
        class="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-survol"
      >
        <input type="checkbox" :checked="chosen.includes(p.id)" @change="toggle(p.id)" />
        <span class="min-w-0 flex-1 truncate">{{ p.name }}</span>
        <span
          v-if="p.sonSysteme"
          class="shrink-0 rounded bg-actif px-1.5 py-0.5 text-xs text-doux"
          >{{ t('audio.sonSysteme') }}</span
        >
      </label>

      <button
        class="mt-3 w-full rounded-md bg-erreur-plein px-3 py-1.5 text-sm font-medium text-sur-plein hover:opacity-90 disabled:opacity-50"
        :disabled="!chosen.length"
        @click="demarrer"
      >
        {{ t('audio.demarrerLEnregistrement') }}
      </button>
    </div>

    <div
      v-if="etat.enCours"
      class="absolute right-0 z-20 mt-1 w-40 rounded-lg border border-bordure bg-surface p-2 shadow-lg"
    >
      <div
        class="h-1.5 overflow-hidden rounded-full"
        :style="{ background: 'var(--viz-piste)' }"
      >
        <div
          class="h-full rounded-r-[4px] transition-[width] duration-75"
          :style="{ width: `${etat.level * 100}%`, background: 'var(--viz-serie-1)' }"
        />
      </div>
      <p class="mt-1 text-center text-xs text-doux">{{ t('audio.niveauDEntree') }}</p>
    </div>
  </div>
</template>
