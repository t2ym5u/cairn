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
import type { Encadre } from '../domain/callouts'
import type { ReglesFormat } from '../features/formatting/domain/format'
import { LANGUES_UI, type LangueUI } from '../domain/i18n'
import type { EmbedderPort, IndexPort, JournalPort } from '../ports'
import type { Entity } from '../domain/types'
import Embeddings from '../features/semantic/ui/Embeddings.vue'
import Journal from '../features/journal/ui/Journal.vue'
import { useT } from './i18n-context'
import { ref } from 'vue'
import { FONCTIONNALITES } from '../features'

const t = useT()

/**
 * Which features are unfolded.
 *
 * Folded by default: the panel lists nine features, and showing every one's
 * settings at once turned it into the catch-all it is meant to replace.
 * Nothing is persisted — a fold is a reading posture, not a preference.
 */
const deplie = ref(new Set<string>())

/* ------------------------------------------------------------- formatage */

const REGLES_FORMAT = Object.keys(DEFAUTS.reglesFormat) as (keyof ReglesFormat)[]

const majRegleFormat = (regle: keyof ReglesFormat, actif: boolean) =>
  emit('update', {
    reglesFormat: { ...props.settings.reglesFormat, [regle]: actif },
  })

/* -------------------------------------------------------------- encadrés */

/** `<input type="color">` only understands `#rrggbb`; a token is not one. */
const couleurLisible = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888')

const ecrireEncadres = (v: Encadre[]) => emit('update', { encadres: v })

const ajouterEncadre = () =>
  ecrireEncadres([
    ...props.settings.encadres,
    { type: '', couleur: '#888888', icone: '' },
  ])

const majEncadre = (i: number, patch: Partial<Encadre>) =>
  ecrireEncadres(
    props.settings.encadres.map((e, k) => (k === i ? { ...e, ...patch } : e)),
  )

const retirerEncadre = (i: number) =>
  ecrireEncadres(props.settings.encadres.filter((_, k) => k !== i))

/* ------------------------------------------------------------- variables */

/**
 * Vault-wide values handed to the code cells.
 *
 * A name that is not a valid identifier is dropped on load, so it is also
 * refused here: a variable one cannot name in the code is a trap.
 */
const NOM_VALIDE = /^[A-Za-z_$][\w$]*$/

function ecrireVariables(v: Record<string, string>) {
  emit('update', { variables: v })
}

function ajouterVariable() {
  let nom = 'nouvelle'
  let n = 2
  while (nom in props.settings.variables) nom = `nouvelle${n++}`
  ecrireVariables({ ...props.settings.variables, [nom]: '' })
}

const majVariable = (nom: string, value: string) =>
  ecrireVariables({ ...props.settings.variables, [nom]: value })

function renommerVariable(depuis: string, vers: string) {
  const propre = vers.trim()
  if (!NOM_VALIDE.test(propre) || propre === depuis) return
  const v: Record<string, string> = {}
  // On reconstruit dans l'ordre : renommer ne doit pas déplacer la ligne.
  for (const [k, val] of Object.entries(props.settings.variables)) {
    v[k === depuis ? propre : k] = val
  }
  ecrireVariables(v)
}

function retirerVariable(nom: string) {
  const { [nom]: _retire, ...reste } = props.settings.variables
  ecrireVariables(reste)
}

function basculer(id: string) {
  const s = new Set(deplie.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  deplie.value = s
}

/**
 * Language names are written in their own language, never translated: someone
 * who has landed in the wrong language must still recognise their own.
 */
const LIBELLE_LANGUE_UI: Record<LangueUI, string> = {
  systeme: 'Système / System',
  fr: 'Français',
  en: 'English',
}

const props = defineProps<{
  settings: Reglages
  journal: JournalPort
  /** Pour l'indexation sémantique, qui se pilote depuis ici. */
  entities: Entity[]
  index: IndexPort
  embedder: EmbedderPort
}>()
const emit = defineEmits<{
  update: [patch: Partial<Reglages>]
  reset: []
  annuler: [resolve: (raison: string | null) => void]
}>()

const LIBELLE_THEME: Record<(typeof THEMES)[number], string> = {
  systeme: 'theme.systeme',
  clair: 'theme.clair',
  sombre: 'theme.sombre',
  custom: 'theme.custom',
}
/** Transcription languages, translated like any other displayed label. */
const libelleLangue = (l: (typeof LANGUES)[number]): string => t(`settings.langue.${l}`)
const LIBELLE_MOTEUR: Record<(typeof MOTEURS)[number], string> = {
  ollama: 'Ollama (local)',
  claude: 'Claude (API)',
}

const set = (key: keyof Reglages, value: unknown) =>
  emit('update', { [key]: value } as Partial<Reglages>)

/* --------------------------------------------------------------- polices */

const ROLES: { key: RolePolice; label: string; aide: string }[] = [
  { key: 'interface', label: 'settings.interface', aide: 'settings.menusListesPanneaux' },
  { key: 'notes', label: 'settings.notes', aide: 'settings.lectureEtEditionDuCorps' },
  { key: 'code', label: 'settings.code', aide: 'settings.cheminsCellulesModeSource' },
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
  { minutes: 0, label: 'settings.jamais' },
  { minutes: 5, label: 'settings.toutesLes5Min' },
  { minutes: 15, label: 'settings.tousLesQuartsDHeure' },
  { minutes: 60, label: 'settings.toutesLesHeures' },
  { minutes: 480, label: 'settings.deuxFoisParJour' },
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
    calendriers: props.settings.calendriers.map((c) =>
      c.id === id ? { ...c, ...patch } : c,
    ),
  })

const retirerCalendrier = (id: string) =>
  emit('update', { calendriers: props.settings.calendriers.filter((c) => c.id !== id) })

const field =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <!--
    Une page, pas une popin : les réglages se lisent et se parcourent comme
    une note. Une fenêtre modale impose de tout refermer pour vérifier l'effet
    d'un réglage, et interdit de garder le panneau ouvert à côté.
  -->
  <div class="mx-auto max-w-3xl px-8 py-6">
    <div>
      <header class="mb-4">
        <h1 class="text-xl font-semibold">{{ t('settings.reglages') }}</h1>
      </header>

      <!-- ====================================================== apparence -->
      <section class="mb-5 rounded-lg border border-bordure p-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">
          {{ t('settings.apparence') }}
        </h3>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label class="text-sm">{{ t('settings.theme') }}</label>
          <div class="flex rounded-md border border-forte">
            <button
              v-for="th in THEMES"
              :key="th"
              class="px-3 py-1 text-sm first:rounded-l-md last:rounded-r-md"
              :class="settings.theme === th ? 'bg-actif' : 'hover:bg-survol'"
              @click="set('theme', th)"
            >
              {{ t(LIBELLE_THEME[th]) }}
            </button>
          </div>
        </div>

        <div
          v-if="settings.theme === 'custom'"
          class="mb-3 rounded-lg border border-bordure p-3"
        >
          <div class="mb-2 flex items-center justify-between gap-4">
            <label class="text-sm">{{ t('settings.paletteDeDepart') }}</label>
            <div class="flex rounded-md border border-forte">
              <button
                v-for="b in ['clair', 'sombre'] as const"
                :key="b"
                class="px-3 py-1 text-sm first:rounded-l-md last:rounded-r-md"
                :class="settings.baseCustom === b ? 'bg-actif' : 'hover:bg-survol'"
                @click="set('baseCustom', b)"
              >
                {{ b === 'clair' ? 'Claire' : 'Sombre' }}
              </button>
            </div>
          </div>
          <p class="mb-2 text-xs text-doux">
            {{ t('settings.lesCouleursNonRedefiniesCi') }}
          </p>

          <div
            v-for="j in JETONS"
            :key="j"
            class="flex items-center justify-between gap-3 py-0.5"
          >
            <span class="text-sm">{{ t(LIBELLE_JETON[j]) }}</span>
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
              >
                {{ t('settings.defaut') }}
              </button>
            </div>
          </div>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">{{ t('settings.couleurDAccent') }}</label>
            <p class="text-xs text-doux">{{ t('settings.barresJaugesEtSelection') }}</p>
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
            >
              {{ t('settings.defaut') }}
            </button>
          </div>
        </div>

        <div class="mb-3 rounded-lg border border-bordure p-3">
          <p class="mb-2 text-sm font-medium">{{ t('settings.encadres') }}</p>
          <p class="mb-2 text-xs text-doux">{{ t('settings.encadresAide') }}</p>

          <div
            v-for="(e, i) in settings.encadres"
            :key="i"
            class="mb-1 flex items-center gap-2"
          >
            <input
              type="text"
              :value="e.type"
              placeholder="rituel"
              :class="`${field} w-32 font-mono text-xs`"
              @change="majEncadre(i, { type: ($event.target as HTMLInputElement).value })"
            />
            <input
              type="color"
              :value="couleurLisible(e.couleur)"
              class="h-7 w-10 shrink-0 cursor-pointer rounded border border-forte bg-transparent"
              @input="
                majEncadre(i, { couleur: ($event.target as HTMLInputElement).value })
              "
            />
            <input
              type="text"
              :value="e.icone"
              maxlength="2"
              placeholder="☕"
              :class="`${field} w-14 text-center`"
              @change="
                majEncadre(i, { icone: ($event.target as HTMLInputElement).value })
              "
            />
            <span class="min-w-0 flex-1 truncate font-mono text-xs text-faible">
              &gt; [!{{ e.type || '…' }}]
            </span>
            <button
              class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
              :title="t('settings.retirer')"
              @click="retirerEncadre(i)"
            >
              ✕
            </button>
          </div>

          <button
            class="mb-4 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
            @click="ajouterEncadre"
          >
            {{ t('settings.ajouterUnEncadre') }}
          </button>

          <p class="mb-2 text-sm font-medium">{{ t('settings.polices') }}</p>
          <p class="mb-3 text-xs text-doux">
            {{ t('settings.uniquementCeQueLeSysteme') }}
          </p>

          <div v-for="r in ROLES" :key="r.key" class="mb-2 last:mb-0">
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <span class="block text-sm">{{ t(r.label) }}</span>
                <span class="block text-xs text-doux">{{ t(r.aide) }}</span>
              </div>
              <select
                :class="field"
                :value="settings.polices[r.key]"
                @change="poserPolice(r.key, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="p in POLICES[r.key]" :key="p.key" :value="p.key">
                  {{ p.name }}
                </option>
                <option :value="PERSONNALISE">{{ t('settings.personnalisee') }}</option>
              </select>
            </div>
            <input
              v-if="settings.polices[r.key] === PERSONNALISE"
              type="text"
              :class="`${field} mt-1.5 w-full`"
              :style="{ fontFamily: `var(--police-${r.key})` }"
              :placeholder="t('settings.nomExactParExempleBerkeley')"
              :value="settings.policesPerso[r.key]"
              @change="poserPolicePerso(r.key, ($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label class="text-sm">{{ t('settings.tailleDuTexte') }}</label>
          <div class="flex items-center gap-2">
            <input
              type="range"
              min="11"
              max="24"
              :value="settings.tailleTexte"
              @input="
                set('tailleTexte', Number(($event.target as HTMLInputElement).value))
              "
            />
            <span class="w-14 text-right text-sm tabular-nums text-doux">
              {{ settings.tailleTexte }}px
            </span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">{{ t('settings.largeurDesNotes') }}</label>
            <p class="text-xs text-doux">{{ t('settings.colonneDeLectureEtD') }}</p>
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
              @input="
                set('largeurTexte', Number(($event.target as HTMLInputElement).value))
              "
            />
            <button
              class="rounded-md border border-forte px-2 py-0.5 text-xs"
              :class="!settings.largeurTexte ? 'bg-actif' : 'hover:bg-survol'"
              :title="t('settings.occuperTouteLaLargeurDisponible')"
              @click="
                set('largeurTexte', settings.largeurTexte ? 0 : DEFAUTS.largeurTexte)
              "
            >
              {{ t('settings.full') }}
            </button>
            <span class="w-14 text-right text-sm tabular-nums text-doux">
              {{ settings.largeurTexte ? `${settings.largeurTexte}px` : '100 %' }}
            </span>
          </div>
        </div>
      </section>

      <!-- =================================================== fonctionnalités -->
      <!--
        Une fonctionnalité par bloc, pliée par défaut : l'en-tête et la bascule
        viennent du registre, seuls les réglages propres restent écrits ici.
        Le manifeste ne porte pas encore de schéma de réglages — le jour où il
        le portera, ce `v-if` par identifiant disparaîtra.
      -->
      <section class="mb-5 rounded-lg border border-bordure p-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">
          {{ t('settings.fonctionnalites') }}
        </h3>

        <div
          v-for="f in FONCTIONNALITES"
          :key="f.id"
          class="mb-2 rounded-lg border border-bordure"
        >
          <div class="flex items-start gap-3 p-3">
            <button
              class="mt-0.5 shrink-0 rounded px-1 text-xs text-faible hover:bg-survol"
              :title="t(deplie.has(f.id) ? 'settings.replier' : 'settings.deplier')"
              :aria-expanded="deplie.has(f.id)"
              @click="basculer(f.id)"
            >
              {{ deplie.has(f.id) ? '▾' : '▸' }}
            </button>

            <button class="min-w-0 flex-1 text-left" @click="basculer(f.id)">
              <span class="block text-sm font-medium">{{ t(f.label) }}</span>
              <span class="block text-xs text-doux">{{ t(f.description) }}</span>
            </button>

            <input
              v-if="f.reglage"
              type="checkbox"
              class="mt-1 shrink-0"
              :title="t('settings.activer')"
              :checked="settings[f.reglage] !== false"
              @change="set(f.reglage, ($event.target as HTMLInputElement).checked)"
            />
            <span
              v-else
              class="mt-0.5 shrink-0 text-xs text-faible"
              :title="t('settings.toujoursActive')"
              >—</span
            >
          </div>

          <div v-if="deplie.has(f.id)" class="border-t border-bordure px-3 pb-3">
            <p v-if="f.permissions?.length" class="mt-3 text-xs text-faible">
              {{ t('settings.permissions') }} <code>{{ f.permissions.join(', ') }}</code>
            </p>

            <template v-if="f.id === 'formatting'">
              <div class="mt-3 border-t border-bordure pt-3">
                <p class="mb-2 text-xs text-doux">
                  {{ t('formatting.formatageAutoAide') }}
                </p>

                <label
                  v-for="r in REGLES_FORMAT"
                  :key="r"
                  class="mb-1 flex cursor-pointer items-center justify-between gap-4 text-sm"
                >
                  <span class="min-w-0">{{ t(`formatting.${r}`) }}</span>
                  <input
                    type="checkbox"
                    class="shrink-0"
                    :checked="settings.reglesFormat[r]"
                    @change="
                      majRegleFormat(r, ($event.target as HTMLInputElement).checked)
                    "
                  />
                </label>

                <label
                  class="mt-3 flex cursor-pointer items-start justify-between gap-4 border-t border-bordure pt-3"
                >
                  <span class="min-w-0">
                    <span class="block text-sm">{{ t('formatting.lintNotes') }}</span>
                    <span class="block text-xs text-doux">
                      {{ t('formatting.lintNotesAide') }}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    class="mt-1 shrink-0"
                    :checked="settings.lintNotes"
                    @change="
                      set('lintNotes', ($event.target as HTMLInputElement).checked)
                    "
                  />
                </label>
              </div>
            </template>

            <template v-if="f.id === 'review'">
              <div class="mt-3 space-y-3 border-t border-bordure pt-3">
                <div class="flex items-start justify-between gap-4">
                  <div class="min-w-0">
                    <label class="text-sm">{{ t('review.limite.reglage') }}</label>
                    <p class="text-xs text-doux">{{ t('review.limite.reglageAide') }}</p>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    :class="`${field} w-20 shrink-0`"
                    :value="settings.limiteProjets"
                    @change="
                      set(
                        'limiteProjets',
                        Number(($event.target as HTMLInputElement).value),
                      )
                    "
                  />
                </div>

                <div class="flex items-center justify-between gap-4">
                  <label class="text-sm">{{ t('review.limite.cadence') }}</label>
                  <div class="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="90"
                      :class="`${field} w-20`"
                      :value="settings.cadenceRevue"
                      @change="
                        set(
                          'cadenceRevue',
                          Number(($event.target as HTMLInputElement).value),
                        )
                      "
                    />
                    <span class="text-sm text-doux">{{ t('review.limite.jours') }}</span>
                  </div>
                </div>
              </div>
            </template>

            <template v-if="f.id === 'cells'">
              <div class="mt-3 border-t border-bordure pt-3">
                <label class="block text-sm">{{ t('settings.variables') }}</label>
                <p class="mb-2 text-xs text-doux">{{ t('settings.variablesAide') }}</p>

                <div
                  v-for="(v, nom) in settings.variables"
                  :key="nom"
                  class="mb-1 flex gap-2"
                >
                  <input
                    type="text"
                    :value="nom"
                    :class="`${field} w-40 font-mono text-xs`"
                    @change="
                      renommerVariable(
                        String(nom),
                        ($event.target as HTMLInputElement).value,
                      )
                    "
                  />
                  <input
                    type="text"
                    :value="v"
                    :class="`${field} min-w-0 flex-1 font-mono text-xs`"
                    @change="
                      majVariable(String(nom), ($event.target as HTMLInputElement).value)
                    "
                  />
                  <button
                    class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
                    :title="t('settings.retirer')"
                    @click="retirerVariable(String(nom))"
                  >
                    ✕
                  </button>
                </div>

                <button
                  class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
                  @click="ajouterVariable"
                >
                  {{ t('settings.ajouterUneVariable') }}
                </button>
              </div>
            </template>

            <template v-if="f.id === 'transcription'">
              <div class="mt-3 border-t border-bordure pt-3">
                <div class="mb-2 flex items-center justify-between gap-4">
                  <label class="text-sm">{{ t('settings.langue') }}</label>
                  <select
                    :class="field"
                    :value="settings.langueTranscription"
                    @change="
                      set(
                        'langueTranscription',
                        ($event.target as HTMLSelectElement).value,
                      )
                    "
                  >
                    <option v-for="l in LANGUES" :key="l" :value="l">
                      {{ libelleLangue(l) }}
                    </option>
                  </select>
                </div>
                <label class="mb-1 block text-sm">{{
                  t('settings.modeleWhisper')
                }}</label>
                <input
                  type="text"
                  :class="`${field} w-full font-mono text-xs`"
                  :value="settings.modeleWhisper"
                  :placeholder="t('settings.cacheWhisperGgmlLargeV3')"
                  @change="
                    set('modeleWhisper', ($event.target as HTMLInputElement).value)
                  "
                />
                <p class="mt-1 text-xs text-doux">
                  Vide : <code>~/.cache/whisper/ggml-tiny.bin</code>
                </p>
              </div>

              <div class="mt-3 border-t border-bordure pt-3">
                <label class="flex cursor-pointer items-start justify-between gap-4">
                  <span class="min-w-0">
                    <span class="block text-sm">{{
                      t('settings.identifierLesIntervenants')
                    }}</span>
                    <!-- eslint-disable vue/no-v-html -- message du catalogue : notre texte -->
                    <span
                      class="block text-xs text-doux"
                      v-html="t('settings.diarisationExplication')"
                    />
                    <!-- eslint-enable vue/no-v-html -->
                  </span>
                  <input
                    type="checkbox"
                    class="mt-1 shrink-0"
                    :checked="settings.diarisation"
                    @change="
                      set('diarisation', ($event.target as HTMLInputElement).checked)
                    "
                  />
                </label>

                <div v-if="settings.diarisation" class="mt-2 space-y-2">
                  <div>
                    <label class="block text-xs text-doux">{{
                      t('settings.modeleDeSegmentation')
                    }}</label>
                    <input
                      type="text"
                      :class="`${field} w-full font-mono text-xs`"
                      :value="settings.modeleSegmentation"
                      :placeholder="t('settings.cacheSherpaSegmentationOnnx')"
                      @change="
                        set(
                          'modeleSegmentation',
                          ($event.target as HTMLInputElement).value,
                        )
                      "
                    />
                  </div>
                  <div>
                    <label class="block text-xs text-doux">{{
                      t('settings.modeleDEmpreinteVocale')
                    }}</label>
                    <input
                      type="text"
                      :class="`${field} w-full font-mono text-xs`"
                      :value="settings.modeleEmpreinte"
                      :placeholder="t('settings.cacheSherpaEmbeddingOnnx')"
                      @change="
                        set('modeleEmpreinte', ($event.target as HTMLInputElement).value)
                      "
                    />
                  </div>
                </div>
              </div>
            </template>

            <template v-if="f.id === 'extraction'">
              <div class="mt-3 border-t border-bordure pt-3">
                <div class="mb-2 flex items-center justify-between gap-4">
                  <label class="text-sm">{{ t('settings.moteurParDefaut') }}</label>
                  <select
                    :class="field"
                    :value="settings.moteurExtraction"
                    @change="
                      set('moteurExtraction', ($event.target as HTMLSelectElement).value)
                    "
                  >
                    <option v-for="m in MOTEURS" :key="m" :value="m">
                      {{ LIBELLE_MOTEUR[m] }}
                    </option>
                  </select>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <label class="text-sm">{{ t('settings.modeleOllama') }}</label>
                  <input
                    type="text"
                    :class="`${field} w-44 font-mono text-xs`"
                    :value="settings.modeleOllama"
                    @change="
                      set('modeleOllama', ($event.target as HTMLInputElement).value)
                    "
                  />
                </div>
                <!-- eslint-disable-next-line vue/no-v-html -- message du catalogue : notre texte, jamais une saisie -->
                <p class="mt-2 text-xs text-doux" v-html="t('settings.cleApiClaude')" />
              </div>
            </template>

            <template v-if="f.id === 'quick-capture'">
              <div
                v-if="settings.captureRapide"
                class="mt-3 flex items-center justify-between gap-4 border-t border-bordure pt-3"
              >
                <div>
                  <label class="text-sm">{{ t('settings.raccourci') }}</label>
                  <p class="text-xs text-doux">
                    Format Tauri, par exemple <code>Alt+Space</code>.
                  </p>
                </div>
                <input
                  type="text"
                  :class="`${field} w-56 font-mono text-xs`"
                  :value="settings.raccourciCapture"
                  @change="
                    set('raccourciCapture', ($event.target as HTMLInputElement).value)
                  "
                />
              </div>
            </template>

            <template v-if="f.id === 'calendar'">
              <p class="mb-3 text-xs text-doux">
                {{ t('settings.urlIcalSecreteDUn') }}
              </p>

              <div v-for="c in settings.calendriers" :key="c.id" class="mb-2">
                <div class="mb-1 flex items-center gap-2">
                  <input
                    type="checkbox"
                    :checked="c.active"
                    :title="t(c.active ? 'settings.affiche' : 'settings.masque')"
                    @change="
                      majCalendrier(c.id, {
                        active: ($event.target as HTMLInputElement).checked,
                      })
                    "
                  />
                  <input
                    type="text"
                    :value="c.name"
                    :placeholder="t('settings.nom')"
                    :class="`${field} min-w-0 flex-1`"
                    @change="
                      majCalendrier(c.id, {
                        name: ($event.target as HTMLInputElement).value,
                      })
                    "
                  />
                  <button
                    class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
                    :title="t('settings.retirer')"
                    @click="retirerCalendrier(c.id)"
                  >
                    ✕
                  </button>
                </div>
                <input
                  type="url"
                  :value="c.url"
                  :placeholder="t('settings.httpsCalendarGoogleComCalendar')"
                  :class="`${field} w-full font-mono text-xs`"
                  @change="
                    majCalendrier(c.id, {
                      url: ($event.target as HTMLInputElement).value,
                    })
                  "
                />
              </div>

              <button
                class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
                @click="ajouterCalendrier"
              >
                {{ t('settings.ajouterUnCalendrier') }}
              </button>

              <label
                class="mt-3 flex items-center gap-2 border-t border-bordure pt-3 text-sm"
              >
                <span class="flex-1">{{ t('settings.rafraichirAutomatiquement') }}</span>
                <select
                  :value="settings.calendrierMinutes"
                  :class="field"
                  @change="
                    set(
                      'calendrierMinutes',
                      Number(($event.target as HTMLSelectElement).value),
                    )
                  "
                >
                  <option v-for="o in INTERVALLES" :key="o.minutes" :value="o.minutes">
                    {{ t(o.label) }}
                  </option>
                </select>
              </label>
              <p class="mt-1 text-xs text-doux">
                {{ t('settings.aussiAuRetourSurL') }}
              </p>
            </template>
          </div>
        </div>

        <!-- Recherche sémantique -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">{{
                t('settings.rechercheSemantique')
              }}</span>
              <span class="block text-xs text-doux">
                {{ t('semantic.description') }}
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.rechercheSemantique"
              @change="
                set('rechercheSemantique', ($event.target as HTMLInputElement).checked)
              "
            />
          </label>

          <div v-if="settings.rechercheSemantique">
            <label class="mt-3 mb-1 block text-sm">{{ t('semantic.modele') }}</label>
            <input
              type="text"
              :class="`${field} w-full font-mono text-xs`"
              :value="settings.modeleEmbedding"
              @change="set('modeleEmbedding', ($event.target as HTMLInputElement).value)"
            />
            <Embeddings :entities="entities" :index="index" :embedder="embedder" />
          </div>
        </div>

        <!-- Raccourcis -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">{{
                t('settings.raccourcisVsCode')
              }}</span>
              <span class="block text-xs text-doux">
                {{ t('settings.deplacerEtDupliquerDesLignes') }}
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.raccourcisVscode"
              @change="
                set('raccourcisVscode', ($event.target as HTMLInputElement).checked)
              "
            />
          </label>
        </div>
      </section>

      <!-- ======================================================== général -->
      <section class="mb-5 rounded-lg border border-bordure p-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">
          {{ t('settings.general') }}
        </h3>

        <div class="mb-3 flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">{{ t('settings.langueDeLInterface') }}</label>
            <p class="text-xs text-doux">
              {{ t('settings.seulsLesTextesAffichesSuivent') }}
            </p>
          </div>
          <select
            :class="field"
            :value="settings.langueUI"
            @change="set('langueUI', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="l in LANGUES_UI" :key="l" :value="l">
              {{ LIBELLE_LANGUE_UI[l] }}
            </option>
          </select>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label class="text-sm">{{ t('settings.modeDOuvertureDUne') }}</label>
          <select
            :class="field"
            :value="settings.modeNoteDefaut"
            @change="set('modeNoteDefaut', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="m in MODES_NOTE" :key="m" :value="m">
              {{ t(`noteView.${m}`) }}
            </option>
          </select>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">{{ t('settings.editeurDeCode') }}</label>
            <p class="text-xs text-doux">{{ t('settings.pourLeBoutonOuvrirLe') }}</p>
          </div>
          <select
            :class="field"
            :value="settings.editeurCode"
            @change="set('editeurCode', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="e in EDITEURS" :key="e" :value="e">
              {{ t(LIBELLE_EDITEUR[e]) }}
            </option>
          </select>
        </div>

        <div class="flex items-center justify-between gap-4">
          <div>
            <label class="text-sm">{{ t('settings.projetDormantApres') }}</label>
            <p class="text-xs text-doux">{{ t('settings.seuilDeLIndicateur') }}</p>
          </div>
          <div class="flex items-center gap-2">
            <input
              type="number"
              min="1"
              max="365"
              :class="`${field} w-20`"
              :value="settings.seuilDormant"
              @change="
                set('seuilDormant', Number(($event.target as HTMLInputElement).value))
              "
            />
            <span class="text-sm text-doux">{{ t('settings.jours') }}</span>
          </div>
        </div>
        <div class="mt-4">
          <Journal
            :journal="journal"
            @annuler="(r: (x: string | null) => void) => emit('annuler', r)"
          />
        </div>
      </section>

      <footer class="mt-4 pt-3">
        <button
          class="text-sm text-doux underline-offset-2 hover:underline"
          @click="emit('reset')"
        >
          {{ t('settings.toutReinitialiser') }}
        </button>
      </footer>
    </div>
  </div>
</template>
