<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { AudioPort, CaptureState, Device } from '../../../ports'
import { useDismiss } from '../../../ui/dismiss'
import { useT } from '../../../ui/i18n-context'

const t = useT()

const props = defineProps<{ audio: AudioPort }>()
const emit = defineEmits<{ finished: [path: string] }>()

const isOpen = ref(false)
const host = ref<HTMLElement>()
useDismiss(host, isOpen, () => (isOpen.value = false))
const devices = ref<Device[]>([])
const chosen = ref<string[]>([])
const state = ref<CaptureState>({ enCours: false, duration: 0, level: 0 })
const error = ref<string>()
let pulse: ReturnType<typeof setInterval> | undefined

async function open() {
  isOpen.value = true
  error.value = undefined
  try {
    devices.value = await props.audio.devices()
    // By default: the microphone and, if present, the device carrying system
    // audio — that is the combination which catches a call whole.
    const systemSound = devices.value.find((p) => p.sonSysteme)
    const micro = devices.value.find((p) => !p.sonSysteme)
    chosen.value = [micro?.id, systemSound?.id].filter((x): x is string => !!x)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
}

async function start() {
  error.value = undefined
  try {
    await props.audio.start(chosen.value)
    pulse = setInterval(() => (state.value = props.audio.state()), 100)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
}

async function stop() {
  clearInterval(pulse)
  try {
    const path = await props.audio.stop()
    state.value = { enCours: false, duration: 0, level: 0 }
    isOpen.value = false
    emit('finished', path)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    state.value = { enCours: false, duration: 0, level: 0 }
  }
}

const toggle = (id: string) => {
  chosen.value = chosen.value.includes(id)
    ? chosen.value.filter((x) => x !== id)
    : [...chosen.value, id]
}

const mmss = (s: number): string =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

onBeforeUnmount(() => clearInterval(pulse))
</script>

<template>
  <div ref="host" class="relative">
    <button
      type="button"
      class="flex items-center gap-1.5 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      :class="state.enCours ? 'border-erreur-bordure text-erreur' : ''"
      @click="state.enCours ? stop() : isOpen ? (isOpen = false) : open()"
    >
      <span
        class="inline-block h-2 w-2 rounded-full"
        :class="state.enCours ? 'animate-pulse bg-erreur-plein' : 'bg-faible'"
      />
      {{
        state.enCours
          ? t('audio.stop', { duration: mmss(state.duration) })
          : t('audio.record')
      }}
    </button>

    <div
      v-if="isOpen && !state.enCours"
      class="absolute right-0 z-20 mt-1 w-80 rounded-lg border border-bordure bg-surface p-3 shadow-lg"
    >
      <p class="mb-2 text-xs text-doux">
        {{ t('audio.deviceHint') }}
      </p>

      <p v-if="error" class="mb-2 text-xs text-alerte">{{ error }}</p>
      <p v-if="!devices.length" class="text-xs text-doux">
        {{ t('audio.noInput') }}
      </p>

      <label
        v-for="p in devices"
        :key="p.id"
        class="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-survol"
      >
        <input type="checkbox" :checked="chosen.includes(p.id)" @change="toggle(p.id)">
        <span class="min-w-0 flex-1 truncate">{{ p.name }}</span>
        <span
          v-if="p.sonSysteme"
          class="shrink-0 rounded bg-actif px-1.5 py-0.5 text-xs text-doux"
          >{{
            t('audio.systemAudio')
          }}</span
        >
      </label>

      <button
        type="button"
        class="mt-3 w-full rounded-md bg-erreur-plein px-3 py-1.5 text-sm font-medium text-sur-plein hover:opacity-90 disabled:opacity-50"
        :disabled="!chosen.length"
        @click="start"
      >
        {{ t('audio.startRecording') }}
      </button>
    </div>

    <div
      v-if="state.enCours"
      class="absolute right-0 z-20 mt-1 w-40 rounded-lg border border-bordure bg-surface p-2 shadow-lg"
    >
      <div
        class="h-1.5 overflow-hidden rounded-full"
        :style="{ background: 'var(--viz-piste)' }"
      >
        <div
          class="h-full rounded-r-[4px] transition-[width] duration-75"
          :style="{ width: `${state.level * 100}%`, background: 'var(--viz-serie-1)' }"
        />
      </div>
      <p class="mt-1 text-center text-xs text-doux">{{ t('audio.inputLevel') }}</p>
    </div>
  </div>
</template>
