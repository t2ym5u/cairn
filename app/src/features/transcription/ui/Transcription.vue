<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  attribuer,
  intervenants,
  libelleIntervenant,
  versMarkdownAttribue,
} from '../domain/diarization'
import { versMarkdown } from '../domain/whisper'
import type { Meeting } from '../../../domain/types'
import type { DiarizerPort, ShellPort, TranscriberPort } from '../../../ports'
import { useReglages } from '../../../ui/settings-context'
import { useT } from '../../../ui/i18n-context'
import { messageDe } from '../../../domain/errors'

const t = useT()

const props = defineProps<{
  meeting: Meeting
  transcriber: TranscriberPort
  diarizer: DiarizerPort
  shell: ShellPort
}>()
const emit = defineEmits<{ transcribed: [markdown: string] }>()

const busy = ref(false)
const avancement = ref(0)
const error = ref<string>()
const settings = useReglages()
const langue = ref<string>(settings.value.langueTranscription)

/* ------------------------------------------------------------ diarisation */

/**
 * Speaker identification, offered only when it can actually be delivered.
 *
 * Two ONNX models are needed and nothing ships them, so the control appears
 * only once `disponible()` says yes — a checkbox that always fails is worse
 * than no checkbox.
 */
const diarisable = ref(false)
const separer = ref(settings.value.diarisation)
/** Phase shown while running: the two tools run one after the other. */
const phase = ref<'transcription' | 'diarisation'>('transcription')
/** Speakers found by the last run, for the « who is who » mapping. */
const voix = ref<string[]>([])

onMounted(async () => {
  if (settings.value.transcription) diarisable.value = await props.diarizer.disponible()
})

async function transcrire() {
  if (!props.meeting.audio) return
  busy.value = true
  avancement.value = 0
  error.value = undefined
  try {
    phase.value = 'transcription'
    const segments = await props.transcriber.transcrire(props.meeting.audio, {
      langue: langue.value,
      progression: (p) => (avancement.value = p),
    })
    if (!segments.length) {
      error.value = t('transcription.aucuneParoleDetectee')
      return
    }

    if (!(diarisable.value && separer.value)) {
      voix.value = []
      emit('transcribed', versMarkdown(segments))
      return
    }

    // A failing diarisation must not cost the transcription that succeeded.
    phase.value = 'diarisation'
    try {
      const tours = await props.diarizer.segmenter(props.meeting.audio)
      const attribues = attribuer(segments, tours)
      voix.value = intervenants(attribues)
      const noms = Object.fromEntries(voix.value.map((v) => [v, libelleIntervenant(v)]))
      emit('transcribed', versMarkdownAttribue(attribues, noms))
    } catch (e) {
      voix.value = []
      error.value = t('transcription.diarisationEchouee', {
        erreur: messageDe(e, t),
      })
      emit('transcribed', versMarkdown(segments))
    }
  } catch (e) {
    error.value = messageDe(e, t)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="mb-6 rounded-lg border border-bordure p-4">
    <div class="flex flex-wrap items-center gap-3">
      <button
        class="font-mono text-xs text-doux underline-offset-2 hover:underline"
        :title="t('transcription.ouvrirLEnregistrementDansL')"
        @click="shell.ouvrirChemin(meeting.audio!)"
      >
        {{ meeting.audio }}
      </button>

      <select
        v-model="langue"
        class="ml-auto rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
        :disabled="busy"
      >
        <option value="fr">{{ t('transcription.francais') }}</option>
        <option value="en">{{ t('transcription.anglais') }}</option>
        <option value="de">{{ t('transcription.allemand') }}</option>
        <option value="es">{{ t('transcription.espagnol') }}</option>
      </select>

      <label
        v-if="diarisable"
        class="flex items-center gap-1.5 text-xs text-doux"
        :title="t('transcription.attribuerChaquePassageAUn')"
      >
        <input v-model="separer" type="checkbox" :disabled="busy" />
        {{ t('transcription.intervenants') }}
      </label>

      <button
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol disabled:opacity-50"
        :disabled="busy"
        @click="transcrire"
      >
        {{
          t(
            meeting.transcribedAt
              ? 'transcription.retranscrire'
              : 'transcription.transcrire',
          )
        }}
      </button>
    </div>

    <p v-if="voix.length" class="mt-2 text-xs text-doux">
      {{ t('transcription.voixDistinguees', { n: voix.length }) }}
    </p>

    <div v-if="busy" class="mt-3">
      <!-- La diarisation ne rend pas compte de son avancement : barre animée. -->
      <div
        class="h-1.5 overflow-hidden rounded-full"
        :style="{ background: 'var(--viz-piste)' }"
      >
        <div
          class="h-full rounded-r-[4px] transition-[width]"
          :class="phase === 'diarisation' ? 'animate-pulse' : ''"
          :style="{
            width: phase === 'diarisation' ? '100%' : `${avancement * 100}%`,
            background: 'var(--viz-serie-1)',
          }"
        />
      </div>
      <p class="mt-1 text-xs text-doux">
        <template v-if="phase === 'diarisation'">
          {{ t('transcription.identificationDesIntervenants') }}
        </template>
        <template v-else>
          Transcription en cours — {{ Math.round(avancement * 100) }} %
        </template>
      </p>
    </div>

    <p v-else-if="meeting.transcribedAt" class="mt-2 text-xs text-doux">
      Transcrit le {{ meeting.transcribedAt.slice(0, 10) }}.
    </p>

    <pre
      v-if="error"
      class="mt-3 whitespace-pre-wrap rounded-md bg-alerte-fond p-3 font-sans text-xs text-alerte"
      >{{ error }}</pre>
  </section>
</template>
