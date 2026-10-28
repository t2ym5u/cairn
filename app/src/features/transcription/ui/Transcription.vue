<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  attribute,
  speakers,
  speakerLabel,
  toAttributedMarkdown,
} from '../domain/diarization'
import { toMarkdown } from '../domain/whisper'
import type { Meeting } from '../../../domain/types'
import type { DiarizerPort, ShellPort, TranscriberPort } from '../../../ports'
import { useSettings } from '../../../ui/settings-context'
import { useT } from '../../../ui/i18n-context'
import { messageOf } from '../../../domain/errors'

const t = useT()

const props = defineProps<{
  meeting: Meeting
  transcriber: TranscriberPort
  diarizer: DiarizerPort
  shell: ShellPort
}>()
const emit = defineEmits<{ transcribed: [markdown: string] }>()

const busy = ref(false)
const progressOf = ref(0)
const error = ref<string>()
const settings = useSettings()
const spokenLang = ref<string>(settings.value.langueTranscription)

/* ------------------------------------------------------------ diarisation */

/**
 * Speaker identification, offered only when it can actually be delivered.
 *
 * Two ONNX models are needed and nothing ships them, so the control appears
 * only once `available()` says yes — a checkbox that always fails is worse
 * than no checkbox.
 */
const canDiarize = ref(false)
const separateSpeakers = ref(settings.value.diarisation)
/** Phase shown while running: the two tools run one after the other. */
const phase = ref<'transcription' | 'diarisation'>('transcription')
/** Speakers found by the last run, for the « who is who » mapping. */
const voices = ref<string[]>([])

onMounted(async () => {
  if (settings.value.transcription) canDiarize.value = await props.diarizer.available()
})

async function transcribe() {
  if (!props.meeting.audio) return
  busy.value = true
  progressOf.value = 0
  error.value = undefined
  try {
    phase.value = 'transcription'
    const segments = await props.transcriber.transcribe(props.meeting.audio, {
      spokenLang: spokenLang.value,
      progression: (p) => (progressOf.value = p),
    })
    if (!segments.length) {
      error.value = t('transcription.noSpeechDetected')
      return
    }

    if (!(canDiarize.value && separateSpeakers.value)) {
      voices.value = []
      emit('transcribed', toMarkdown(segments))
      return
    }

    // A failing diarisation must not cost the transcription that succeeded.
    phase.value = 'diarisation'
    try {
      const turns = await props.diarizer.segmenter(props.meeting.audio)
      const attribues = attribute(segments, turns)
      voices.value = speakers(attribues)
      const names = Object.fromEntries(voices.value.map((v) => [v, speakerLabel(v)]))
      emit('transcribed', toAttributedMarkdown(attribues, names))
    } catch (e) {
      voices.value = []
      error.value = t('transcription.diarisationFailed', {
        erreur: messageOf(e, t),
      })
      emit('transcribed', toMarkdown(segments))
    }
  } catch (e) {
    error.value = messageOf(e, t)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="mb-6 rounded-lg border border-bordure p-4">
    <div class="flex flex-wrap items-center gap-3">
      <button
        type="button"
        class="font-mono text-xs text-doux underline-offset-2 hover:underline"
        :title="t('transcription.openRecording')"
        @click="shell.ouvrirChemin(meeting.audio!)"
      >
        {{ meeting.audio }}
      </button>

      <select
        v-model="spokenLang"
        class="ml-auto rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
        :disabled="busy"
      >
        <option value="fr">{{ t('transcription.french') }}</option>
        <option value="en">{{ t('transcription.english') }}</option>
        <option value="de">{{ t('transcription.german') }}</option>
        <option value="es">{{ t('transcription.spanish') }}</option>
      </select>

      <label
        v-if="canDiarize"
        class="flex items-center gap-1.5 text-xs text-doux"
        :title="t('transcription.attributeToSpeaker')"
      >
        <input v-model="separateSpeakers" type="checkbox" :disabled="busy">
        {{ t('transcription.speakers') }}
      </label>

      <button
        type="button"
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol disabled:opacity-50"
        :disabled="busy"
        @click="transcribe"
      >
        {{
          t(
            meeting.transcribedAt
              ? 'transcription.transcribeAgain'
              : 'transcription.transcribe',
          )
        }}
      </button>
    </div>

    <p v-if="voices.length" class="mt-2 text-xs text-doux">
      {{ t('transcription.voicesIdentified', { n: voices.length }) }}
    </p>

    <div v-if="busy" class="mt-3">
      <!-- Diarization reports no progress of its own: an animated bar. -->
      <div
        class="h-1.5 overflow-hidden rounded-full"
        :style="{ background: 'var(--viz-piste)' }"
      >
        <div
          class="h-full rounded-r-[4px] transition-[width]"
          :class="phase === 'diarisation' ? 'animate-pulse' : ''"
          :style="{
            width: phase === 'diarisation' ? '100%' : `${progressOf * 100}%`,
            background: 'var(--viz-serie-1)',
          }"
        />
      </div>
      <p class="mt-1 text-xs text-doux">
        <template v-if="phase === 'diarisation'">
          {{ t('transcription.identifyingSpeakers') }}
        </template>
        <template v-else>
          Transcription en cours — {{ Math.round(progressOf * 100) }} %
        </template>
      </p>
    </div>

    <p v-else-if="meeting.transcribedAt" class="mt-2 text-xs text-doux">
      {{ t('transcription.transcribedOn', { date: meeting.transcribedAt.slice(0, 10) }) }}
    </p>

    <pre
      v-if="error"
      class="mt-3 whitespace-pre-wrap rounded-md bg-alerte-fond p-3 font-sans text-xs text-alerte"
    >{{ error }}</pre>
  </section>
</template>
