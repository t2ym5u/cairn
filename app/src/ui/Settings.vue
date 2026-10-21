<script setup lang="ts">
import {
  DEFAUTS,
  EDITEURS,
  JETONS,
  LANGUES,
  LIBELLE_EDITEUR,
  LIBELLE_JETON,
  MODES_NOTE,
  MOTEURS,
  THEMES,
  PERSONNALISE,
  POLICES,
  type Calendrier,
  type Jeton,
  type Reglages,
  type RolePolice,
} from '../domain/settings'
import type { JournalPort } from '../ports'
import Journal from '../features/journal/ui/Journal.vue'

const props = defineProps<{ settings: Reglages; journal: JournalPort }>()
const emit = defineEmits<{ update: [patch: Partial<Reglages>]; reset: [] }>()

const ouvert = defineModel<boolean>('ouvert', { default: false })

const LIBELLE_THEME: Record<(typeof THEMES)[number], string> = {
  systeme: 'Système',
  clair: 'Clair',
  sombre: 'Sombre',
  custom: 'Perso',
}
const LIBELLE_MODE: Record<(typeof MODES_NOTE)[number], string> = {
  apercu: 'Aperçu',
  edition: 'Édition',
  source: 'Source',
}
const LIBELLE_LANGUE: Record<(typeof LANGUES)[number], string> = {
  fr: 'Français',
  en: 'Anglais',
  de: 'Allemand',
  es: 'Espagnol',
}
const LIBELLE_MOTEUR: Record<(typeof MOTEURS)[number], string> = {
  ollama: 'Ollama (local)',
  claude: 'Claude (API)',
}

const set = (key: keyof Reglages, value: unknown) =>
  emit('update', { [key]: value } as Partial<Reglages>)

/* --------------------------------------------------------------- polices */

const ROLES: { key: RolePolice; label: string; aide: string }[] = [
  { key: 'interface', label: 'Interface', aide: 'Menus, listes, panneaux.' },
  { key: 'notes', label: 'Notes', aide: 'Lecture et édition du corps.' },
  { key: 'code', label: 'Code', aide: 'Chemins, cellules, mode Source.' },
]

const poserPolice = (role: RolePolice, key: string) =>
  emit('update', { polices: { ...props.settings.polices, [role]: key } })

const poserPolicePerso = (role: RolePolice, name: string) =>
  emit('update', { policesPerso: { ...props.settings.policesPerso, [role]: name } })

/* ------------------------------------------------------------- apparence */

function couleurJeton(jeton: Jeton): string {
  const chosen = props.settings.palette[jeton]
  if (chosen) return chosen
  const calculee = getComputedStyle(document.documentElement)
    .getPropertyValue(`--th-${jeton}`)
    .trim()
  return /^#[0-9a-f]{6}$/i.test(calculee) ? calculee : '#808080'
}

const poserJeton = (jeton: Jeton, value: string) =>
  emit('update', { palette: { ...props.settings.palette, [jeton]: value } })

const retirerJeton = (jeton: Jeton) => {
  const { [jeton]: _retire, ...reste } = props.settings.palette
  emit('update', { palette: reste })
}

/* ----------------------------------------------------------- calendriers */

/** An ICS subscription is republished every few minutes at best. */
const INTERVALLES = [
  { minutes: 0, label: 'jamais' },
  { minutes: 5, label: 'toutes les 5 min' },
  { minutes: 15, label: 'tous les quarts d\'heure' },
  { minutes: 60, label: 'toutes les heures' },
  { minutes: 480, label: 'deux fois par jour' },
]

let compteur = 0
const newId = () => `cal-${Date.now().toString(36)}-${compteur++}`

const ajouterCalendrier = () =>
  emit('update', {
    calendriers: [
      ...props.settings.calendriers,
      { id: newId(), name: 'Nouveau calendrier', url: '', active: true },
    ],
  })

const majCalendrier = (id: string, patch: Partial<Calendrier>) =>
  emit('update', {
    calendriers: props.settings.calendriers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
  })

const retirerCalendrier = (id: string) =>
  emit('update', { calendriers: props.settings.calendriers.filter((c) => c.id !== id) })

const field =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <div
    v-if="ouvert"
    class="fixed inset-0 z-50 flex items-start justify-center bg-voile p-8"
    @click.self="ouvert = false"
  >
    <div
      class="max-h-full w-[36rem] overflow-y-auto rounded-xl border border-bordure bg-surface shadow-xl"
    >
      <header
        class="sticky top-0 flex items-center justify-between border-b border-bordure bg-surface px-5 py-3"
      >
        <h2 class="font-semibold">Réglages</h2>
        <button class="rounded px-2 py-1 text-sm hover:bg-survol" @click="ouvert = false">✕</button>
      </header>

      <!-- ====================================================== apparence -->
      <section class="border-b border-bordure px-5 py-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">Apparence</h3>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label class="text-sm">Thème</label>
          <div class="flex rounded-md border border-forte">
            <button
              v-for="t in THEMES"
              :key="t"
              class="px-3 py-1 text-sm first:rounded-l-md last:rounded-r-md"
              :class="settings.theme === t ? 'bg-actif' : 'hover:bg-survol'"
              @click="set('theme', t)"
            >{{ LIBELLE_THEME[t] }}</button>
          </div>
        </div>

        <div v-if="settings.theme === 'custom'" class="mb-3 rounded-lg border border-bordure p-3">
          <div class="mb-2 flex items-center justify-between gap-4">
            <label class="text-sm">Palette de départ</label>
            <div class="flex rounded-md border border-forte">
              <button
                v-for="b in (['clair', 'sombre'] as const)"
                :key="b"
                class="px-3 py-1 text-sm first:rounded-l-md last:rounded-r-md"
                :class="settings.baseCustom === b ? 'bg-actif' : 'hover:bg-survol'"
                @click="set('baseCustom', b)"
              >{{ b === 'clair' ? 'Claire' : 'Sombre' }}</button>
            </div>
          </div>
          <p class="mb-2 text-xs text-doux">
            Les couleurs non redéfinies ci-dessous viennent de cette base.
          </p>

          <div v-for="j in JETONS" :key="j" class="flex items-center justify-between gap-3 py-0.5">
            <span class="text-sm">{{ LIBELLE_JETON[j] }}</span>
            <div class="flex items-center gap-2">
              <input
                type="color"
                :value="couleurJeton(j)"
                class="h-7 w-10 cursor-pointer rounded border border-forte bg-transparent"
                @input="poserJeton(j, ($event.target as HTMLInputElement).value)"
              />
              <button
                class="w-12 text-right text-xs text-doux underline-offset-2 hover:underline disabled:opacity-0"
                :disabled="!settings.palette[j]"
                @click="retirerJeton(j)"
              >défaut</button>
            </div>
          </div>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">Couleur d'accent</label>
            <p class="text-xs text-doux">Barres, jauges et sélection.</p>
          </div>
          <div class="flex items-center gap-2">
            <input
              type="color"
              :value="settings.accent"
              class="h-8 w-12 cursor-pointer rounded border border-forte bg-transparent"
              @input="set('accent', ($event.target as HTMLInputElement).value)"
            />
            <button
              class="text-xs text-doux underline-offset-2 hover:underline"
              @click="set('accent', DEFAUTS.accent)"
            >défaut</button>
          </div>
        </div>

        <div class="mb-3 rounded-lg border border-bordure p-3">
          <p class="mb-2 text-sm font-medium">Polices</p>
          <p class="mb-3 text-xs text-doux">
            Uniquement ce que le système fournit : rien n'est chargé depuis le
            réseau. « Personnalisée » accepte le nom exact d'une police
            installée sur la machine.
          </p>

          <div v-for="r in ROLES" :key="r.key" class="mb-2 last:mb-0">
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <span class="block text-sm">{{ r.label }}</span>
                <span class="block text-xs text-doux">{{ r.aide }}</span>
              </div>
              <select
                :class="field"
                :value="settings.polices[r.key]"
                @change="poserPolice(r.key, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="p in POLICES[r.key]" :key="p.key" :value="p.key">
                  {{ p.name }}
                </option>
                <option :value="PERSONNALISE">Personnalisée…</option>
              </select>
            </div>
            <input
              v-if="settings.polices[r.key] === PERSONNALISE"
              type="text"
              :class="`${field} mt-1.5 w-full`"
              :style="{ fontFamily: `var(--police-${r.key})` }"
              placeholder="Nom exact, par exemple Berkeley Mono"
              :value="settings.policesPerso[r.key]"
              @change="poserPolicePerso(r.key, ($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label class="text-sm">Taille du texte</label>
          <div class="flex items-center gap-2">
            <input
              type="range"
              min="11"
              max="24"
              :value="settings.tailleTexte"
              @input="set('tailleTexte', Number(($event.target as HTMLInputElement).value))"
            />
            <span class="w-14 text-right text-sm tabular-nums text-doux">
              {{ settings.tailleTexte }}px
            </span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">Largeur des notes</label>
            <p class="text-xs text-doux">Colonne de lecture et d'édition.</p>
          </div>
          <div class="flex items-center gap-2">
            <input
              type="range"
              min="480"
              max="1600"
              step="20"
              :value="settings.largeurTexte || DEFAUTS.largeurTexte"
              :disabled="!settings.largeurTexte"
              class="disabled:opacity-40"
              @input="set('largeurTexte', Number(($event.target as HTMLInputElement).value))"
            />
            <button
              class="rounded-md border border-forte px-2 py-0.5 text-xs"
              :class="!settings.largeurTexte ? 'bg-actif' : 'hover:bg-survol'"
              title="Occuper toute la largeur disponible"
              @click="set('largeurTexte', settings.largeurTexte ? 0 : DEFAUTS.largeurTexte)"
            >full</button>
            <span class="w-14 text-right text-sm tabular-nums text-doux">
              {{ settings.largeurTexte ? `${settings.largeurTexte}px` : '100 %' }}
            </span>
          </div>
        </div>
      </section>

      <!-- =================================================== fonctionnalités -->
      <!--
        Chaque fonctionnalité porte ses propres réglages, sous sa bascule.
        Les regrouper ailleurs obligeait à chercher dans une liste commune ce
        qui appartenait à quoi.
      -->
      <section class="border-b border-bordure px-5 py-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">
          Fonctionnalités
        </h3>

        <!-- Enregistrement -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Enregistrement audio</span>
              <span class="block text-xs text-doux">Capture micro et son système.</span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.audio"
              @change="set('audio', ($event.target as HTMLInputElement).checked)"
            />
          </label>
        </div>

        <!-- Transcription -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Transcription</span>
              <span class="block text-xs text-doux">whisper.cpp, en local.</span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.transcription"
              @change="set('transcription', ($event.target as HTMLInputElement).checked)"
            />
          </label>

          <div v-if="settings.transcription" class="mt-3 border-t border-bordure pt-3">
            <div class="mb-2 flex items-center justify-between gap-4">
              <label class="text-sm">Langue</label>
              <select
                :class="field"
                :value="settings.langueTranscription"
                @change="set('langueTranscription', ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="l in LANGUES" :key="l" :value="l">{{ LIBELLE_LANGUE[l] }}</option>
              </select>
            </div>
            <label class="mb-1 block text-sm">Modèle whisper</label>
            <input
              type="text"
              :class="`${field} w-full font-mono text-xs`"
              :value="settings.modeleWhisper"
              placeholder="~/.cache/whisper/ggml-large-v3-turbo.bin"
              @change="set('modeleWhisper', ($event.target as HTMLInputElement).value)"
            />
            <p class="mt-1 text-xs text-doux">
              Vide : <code>~/.cache/whisper/ggml-tiny.bin</code>
            </p>
          </div>

          <div v-if="settings.transcription" class="mt-3 border-t border-bordure pt-3">
            <label class="flex cursor-pointer items-start justify-between gap-4">
              <span class="min-w-0">
                <span class="block text-sm">Identifier les intervenants</span>
                <span class="block text-xs text-doux">
                  Attribue chaque passage à une voix, par
                  <code>sherpa-onnx</code>. Exige deux modèles ONNX à
                  télécharger : la segmentation (pyannote) et l'empreinte
                  vocale. Sans eux, la case reste masquée dans la réunion.
                </span>
              </span>
              <input
                type="checkbox"
                class="mt-1 shrink-0"
                :checked="settings.diarisation"
                @change="set('diarisation', ($event.target as HTMLInputElement).checked)"
              />
            </label>

            <div v-if="settings.diarisation" class="mt-2 space-y-2">
              <div>
                <label class="block text-xs text-doux">Modèle de segmentation</label>
                <input
                  type="text"
                  :class="`${field} w-full font-mono text-xs`"
                  :value="settings.modeleSegmentation"
                  placeholder="~/.cache/sherpa/segmentation.onnx"
                  @change="set('modeleSegmentation', ($event.target as HTMLInputElement).value)"
                />
              </div>
              <div>
                <label class="block text-xs text-doux">Modèle d'empreinte vocale</label>
                <input
                  type="text"
                  :class="`${field} w-full font-mono text-xs`"
                  :value="settings.modeleEmpreinte"
                  placeholder="~/.cache/sherpa/embedding.onnx"
                  @change="set('modeleEmpreinte', ($event.target as HTMLInputElement).value)"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Extraction -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Extraction</span>
              <span class="block text-xs text-doux">
                Actions et décisions depuis une transcription.
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.extraction"
              @change="set('extraction', ($event.target as HTMLInputElement).checked)"
            />
          </label>

          <div v-if="settings.extraction" class="mt-3 border-t border-bordure pt-3">
            <div class="mb-2 flex items-center justify-between gap-4">
              <label class="text-sm">Moteur par défaut</label>
              <select
                :class="field"
                :value="settings.moteurExtraction"
                @change="set('moteurExtraction', ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="m in MOTEURS" :key="m" :value="m">{{ LIBELLE_MOTEUR[m] }}</option>
              </select>
            </div>
            <div class="flex items-center justify-between gap-4">
              <label class="text-sm">Modèle Ollama</label>
              <input
                type="text"
                :class="`${field} w-44 font-mono text-xs`"
                :value="settings.modeleOllama"
                @change="set('modeleOllama', ($event.target as HTMLInputElement).value)"
              />
            </div>
            <p class="mt-2 text-xs text-doux">
              Clé d'API Claude :
              <code>security add-generic-password -s personal-hub -a anthropic -w &lt;clé&gt;</code>
            </p>
          </div>
        </div>

        <!-- Cellules -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Cellules de code</span>
              <span class="block text-xs text-doux">
                Exécution TypeScript par Deno, sans accès réseau ni disque.
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.cells"
              @change="set('cells', ($event.target as HTMLInputElement).checked)"
            />
          </label>
        </div>

        <!-- Blocs de requête -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Blocs de requête</span>
              <span class="block text-xs text-doux">Clôtures ```hub rendues en tableaux.</span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.blocsHub"
              @change="set('blocsHub', ($event.target as HTMLInputElement).checked)"
            />
          </label>
        </div>

        <!-- Diagrammes -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Diagrammes</span>
              <span class="block text-xs text-doux">
                Clôtures ```mermaid rendues dans l'aperçu. Obsidian les rend aussi.
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.diagrammes"
              @change="set('diagrammes', ($event.target as HTMLInputElement).checked)"
            />
          </label>
        </div>

        <!-- Recherche sémantique -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Recherche sémantique</span>
              <span class="block text-xs text-alerte">
                Embeddings Ollama. Pas encore câblée — voir ROADMAP.
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.rechercheSemantique"
              @change="set('rechercheSemantique', ($event.target as HTMLInputElement).checked)"
            />
          </label>
        </div>

        <!-- Raccourcis -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Raccourcis VS Code</span>
              <span class="block text-xs text-doux">
                Déplacer et dupliquer des lignes ou des blocs, ⌘D, ⌘/…
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.raccourcisVscode"
              @change="set('raccourcisVscode', ($event.target as HTMLInputElement).checked)"
            />
          </label>
        </div>

        <!-- Capture rapide -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">Capture rapide</span>
              <span class="block text-xs text-doux">
                Fenêtre minimale ouverte par un raccourci global.
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.captureRapide"
              @change="set('captureRapide', ($event.target as HTMLInputElement).checked)"
            />
          </label>

          <div
            v-if="settings.captureRapide"
            class="mt-3 flex items-center justify-between gap-4 border-t border-bordure pt-3"
          >
            <div>
              <label class="text-sm">Raccourci</label>
              <p class="text-xs text-doux">Format Tauri, par exemple <code>Alt+Space</code>.</p>
            </div>
            <input
              type="text"
              :class="`${field} w-56 font-mono text-xs`"
              :value="settings.raccourciCapture"
              @change="set('raccourciCapture', ($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>

        <!-- Calendriers -->
        <div class="rounded-lg border border-bordure p-3">
          <p class="text-sm font-medium">Calendriers</p>
          <p class="mb-3 text-xs text-doux">
            URL iCal secrète d'un calendrier Google ou Outlook. Lecture seule, aucun
            compte ni autorisation à demander. Cette URL est un secret : quiconque
            l'a lit ton agenda.
          </p>

          <div v-for="c in settings.calendriers" :key="c.id" class="mb-2">
            <div class="mb-1 flex items-center gap-2">
              <input
                type="checkbox"
                :checked="c.active"
                :title="c.active ? 'Affiché dans l\'agenda' : 'Masqué'"
                @change="majCalendrier(c.id, { active: ($event.target as HTMLInputElement).checked })"
              />
              <input
                type="text"
                :value="c.name"
                placeholder="Nom"
                :class="`${field} min-w-0 flex-1`"
                @change="majCalendrier(c.id, { name: ($event.target as HTMLInputElement).value })"
              />
              <button
                class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
                title="Retirer"
                @click="retirerCalendrier(c.id)"
              >✕</button>
            </div>
            <input
              type="url"
              :value="c.url"
              placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
              :class="`${field} w-full font-mono text-xs`"
              @change="majCalendrier(c.id, { url: ($event.target as HTMLInputElement).value })"
            />
          </div>

          <button
            class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
            @click="ajouterCalendrier"
          >+ Ajouter un calendrier</button>

          <label class="mt-3 flex items-center gap-2 border-t border-bordure pt-3 text-sm">
            <span class="flex-1">Rafraîchir automatiquement</span>
            <select
              :value="settings.calendrierMinutes"
              :class="field"
              @change="set('calendrierMinutes', Number(($event.target as HTMLSelectElement).value))"
            >
              <option
                v-for="o in INTERVALLES"
                :key="o.minutes"
                :value="o.minutes"
              >{{ o.label }}</option>
            </select>
          </label>
          <p class="mt-1 text-xs text-doux">
            Aussi au retour sur l'application, et à la demande depuis l'agenda.
          </p>
        </div>
      </section>

      <!-- ======================================================== général -->
      <section class="px-5 py-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">Général</h3>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label class="text-sm">Mode d'ouverture d'une note</label>
          <select
            :class="field"
            :value="settings.modeNoteDefaut"
            @change="set('modeNoteDefaut', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="m in MODES_NOTE" :key="m" :value="m">{{ LIBELLE_MODE[m] }}</option>
          </select>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">Éditeur de code</label>
            <p class="text-xs text-doux">Pour le bouton « Ouvrir le dépôt » d'un projet.</p>
          </div>
          <select
            :class="field"
            :value="settings.editeurCode"
            @change="set('editeurCode', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="e in EDITEURS" :key="e" :value="e">{{ LIBELLE_EDITEUR[e] }}</option>
          </select>
        </div>

        <div class="flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">Projet dormant après</label>
            <p class="text-xs text-doux">Seuil de l'indicateur.</p>
          </div>
          <div class="flex items-center gap-2">
            <input
              type="number"
              min="1"
              max="365"
              :class="`${field} w-20`"
              :value="settings.seuilDormant"
              @change="set('seuilDormant', Number(($event.target as HTMLInputElement).value))"
            />
            <span class="text-sm text-doux">jours</span>
          </div>
        </div>
        <div class="mt-4">
          <Journal :journal="journal" />
        </div>
      </section>

      <footer class="border-t border-bordure px-5 py-3">
        <button
          class="text-sm text-doux underline-offset-2 hover:underline"
          @click="emit('reset')"
        >Tout réinitialiser</button>
      </footer>
    </div>
  </div>
</template>
