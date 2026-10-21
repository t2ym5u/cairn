<script setup lang="ts">
import { ref } from 'vue'
import { versMarkdown } from '../domain/whisper'
import type { Meeting } from '../domain/types'
import type { ShellPort, TranscriberPort } from '../ports'
import { useReglages } from './settings-context'

const props = defineProps<{
  meeting: Meeting
  transcriber: TranscriberPort
  shell: ShellPort
}>()
const emit = defineEmits<{ transcribed: [markdown: string] }>()

const busy = ref(false)
const avancement = ref(0)
const error = ref<string>()
const settings = useReglages()
const langue = ref<string>(settings.value.langueTranscription)

async function transcrire() {
  if (!props.meeting.audio) return
  busy.value = true
  avancement.value = 0
  error.value = undefined
  try {
    const segments = await props.transcriber.transcrire(props.meeting.audio, {
      langue: langue.value,
      progression: (p) => (avancement.value = p),
    })
    if (!segments.length) {
      error.value = 'Aucune parole détectée dans l\'enregistrement.'
      return
    }
    emit('transcribed', versMarkdown(segments))
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section
    class="mb-6 rounded-lg border border-bordure p-4"
  >
    <div class="flex flex-wrap items-center gap-3">
      <button
        class="font-mono text-xs text-doux underline-offset-2 hover:underline"
        title="Ouvrir l'enregistrement dans l'application par défaut"
        @click="shell.ouvrirChemin(meeting.audio!)"
      >{{ meeting.audio }}</button>

      <select
        v-model="langue"
        class="ml-auto rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
        :disabled="busy"
      >
        <option value="fr">français</option>
        <option value="en">anglais</option>
        <option value="de">allemand</option>
        <option value="es">espagnol</option>
      </select>

      <button
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol disabled:opacity-50"
        :disabled="busy"
        @click="transcrire"
      >{{ meeting.transcribedAt ? 'Retranscrire' : 'Transcrire' }}</button>
    </div>

    <div v-if="busy" class="mt-3">
      <div class="h-1.5 overflow-hidden rounded-full" :style="{ background: 'var(--viz-piste)' }">
        <div
          class="h-full rounded-r-[4px] transition-[width]"
          :style="{ width: `${avancement * 100}%`, background: 'var(--viz-serie-1)' }"
        />
      </div>
      <p class="mt-1 text-xs text-doux">
        Transcription en cours — {{ Math.round(avancement * 100) }} %
      </p>
    </div>

    <p
      v-else-if="meeting.transcribedAt"
      class="mt-2 text-xs text-doux"
    >Transcrit le {{ meeting.transcribedAt.slice(0, 10) }}.</p>

    <pre
      v-if="error"
      class="mt-3 whitespace-pre-wrap rounded-md bg-alerte-fond p-3 font-sans text-xs text-alerte"
    >{{ error }}</pre>
  </section>
</template>
