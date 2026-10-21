<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { versMarkdown } from '../domain/extraction'
import { proposer, type Esquisse } from '../domain/extraction-entites'
import type { Entity, Meeting } from '../domain/types'
import type { Extraction, ExtractorPort, MoteurExtraction } from '../ports'
import { useReglages } from './reglages-contexte'

const props = defineProps<{
  extractor: ExtractorPort
  transcription: string
  meeting: Meeting
  entites: Entity[]
}>()
const emit = defineEmits<{
  extrait: [markdown: string, resultat: Extraction]
  creer: [esquisses: Esquisse[]]
}>()

const LIBELLE: Record<MoteurExtraction, string> = {
  ollama: 'Ollama (local)',
  claude: 'Claude (API)',
}

const reglages = useReglages()
const moteurs = ref<MoteurExtraction[]>([])
const moteur = ref<MoteurExtraction>(reglages.value.moteurExtraction)
const occupe = ref(false)
const erreur = ref<string>()

/** Propositions relues avant création : rien n'entre au coffre sans accord. */
const esquisses = ref<Esquisse[]>([])
const retenues = ref<Set<number>>(new Set())

const nbRetenues = computed(() => retenues.value.size)

onMounted(async () => {
  moteurs.value = await props.extractor.moteursDisponibles()
  // Le moteur préféré s'il est disponible, sinon le premier qui l'est.
  if (!moteurs.value.includes(moteur.value)) moteur.value = moteurs.value[0]
})

async function extraire() {
  occupe.value = true
  erreur.value = undefined
  try {
    const r = await props.extractor.extraire(props.transcription, moteur.value)
    emit('extrait', versMarkdown(r), r)

    const propositions = proposer(r, props.reunion, props.entites)
    esquisses.value = propositions
    // Ce qui existe déjà reste visible mais décoché : on ne duplique pas par défaut.
    retenues.value = new Set(
      propositions.map((e, i) => (e.deja ? -1 : i)).filter((i) => i >= 0),
    )
  } catch (e) {
    erreur.value = e instanceof Error ? e.message : String(e)
  } finally {
    occupe.value = false
  }
}

function basculer(i: number) {
  const s = new Set(retenues.value)
  s.has(i) ? s.delete(i) : s.add(i)
  retenues.value = s
}

function creer() {
  emit(
    'creer',
    esquisses.value.filter((_, i) => retenues.value.has(i)),
  )
  esquisses.value = []
  retenues.value = new Set()
}
</script>

<template>
  <section class="mb-6 rounded-lg border border-bordure p-4">
    <div class="flex flex-wrap items-center gap-3">
      <span class="text-sm font-medium">Actions et décisions</span>

      <select
        v-model="moteur"
        class="ml-auto rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
        :disabled="occupe || !moteurs.length"
      >
        <option v-for="m in moteurs" :key="m" :value="m">{{ LIBELLE[m] }}</option>
      </select>

      <button
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol disabled:opacity-50"
        :disabled="occupe || !moteurs.length"
        @click="extraire"
      >{{ occupe ? 'Extraction…' : 'Extraire' }}</button>
    </div>

    <p v-if="!moteurs.length" class="mt-2 text-xs text-doux">
      Aucun moteur disponible. Démarrer Ollama (<code>ollama serve</code>), ou ajouter
      la clé d'API au Trousseau :
      <code>security add-generic-password -s personal-hub -a anthropic -w &lt;clé&gt;</code>
    </p>

    <pre
      v-if="erreur"
      class="mt-3 whitespace-pre-wrap rounded-md bg-alerte-fond p-3 font-sans text-xs text-alerte"
    >{{ erreur }}</pre>

    <div v-if="esquisses.length" class="mt-4 border-t border-bordure pt-3">
      <p class="mb-2 text-xs text-doux">
        Relis avant de créer. Les entités créées entrent dans les indicateurs et
        pointent vers cette réunion.
      </p>

      <ul class="mb-3 space-y-1">
        <li v-for="(e, i) in esquisses" :key="i">
          <label class="flex cursor-pointer items-start gap-2 rounded px-1 py-1 hover:bg-survol">
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="retenues.has(i)"
              @change="basculer(i)"
            />
            <span class="min-w-0 flex-1">
              <span class="block text-sm">{{ e.title }}</span>
              <span class="block text-xs text-faible">
                {{ e.genre === 'action' ? 'action' : 'décision' }}
                <template v-if="e.genre === 'action' && e.assigneA">
                  · {{ e.assigneA }}
                </template>
                <template v-if="e.genre === 'action' && e.echeance">
                  · {{ e.due }}
                </template>
                <template v-if="e.genre === 'decision' && e.choix">
                  · {{ e.choice }}
                </template>
                <template v-if="e.deja"> · déjà créée</template>
              </span>
            </span>
          </label>
        </li>
      </ul>

      <div class="flex items-center gap-2">
        <button
          class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
          :disabled="!nbRetenues"
          @click="creer"
        >Créer {{ nbRetenues }} entité{{ nbRetenues > 1 ? 's' : '' }}</button>
        <button
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol"
          @click="esquisses = []"
        >Ignorer</button>
      </div>
    </div>
  </section>
</template>
