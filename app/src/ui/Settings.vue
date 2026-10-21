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

const props = defineProps<{ reglages: Reglages }>()
const emit = defineEmits<{ maj: [patch: Partial<Reglages>]; reinitialiser: [] }>()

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

const poser = (cle: keyof Reglages, valeur: unknown) =>
  emit('maj', { [cle]: valeur } as Partial<Reglages>)

/* --------------------------------------------------------------- polices */

const ROLES: { cle: RolePolice; libelle: string; aide: string }[] = [
  { cle: 'interface', libelle: 'Interface', aide: 'Menus, listes, panneaux.' },
  { cle: 'notes', libelle: 'Notes', aide: 'Lecture et édition du corps.' },
  { cle: 'code', libelle: 'Code', aide: 'Chemins, cellules, mode Source.' },
]

const poserPolice = (role: RolePolice, cle: string) =>
  emit('maj', { polices: { ...props.reglages.polices, [role]: cle } })

const poserPolicePerso = (role: RolePolice, nom: string) =>
  emit('maj', { policesPerso: { ...props.reglages.policesPerso, [role]: nom } })

/* ------------------------------------------------------------- apparence */

function couleurJeton(jeton: Jeton): string {
  const choisi = props.reglages.palette[jeton]
  if (choisi) return choisi
  const calculee = getComputedStyle(document.documentElement)
    .getPropertyValue(`--th-${jeton}`)
    .trim()
  return /^#[0-9a-f]{6}$/i.test(calculee) ? calculee : '#808080'
}

const poserJeton = (jeton: Jeton, valeur: string) =>
  emit('maj', { palette: { ...props.reglages.palette, [jeton]: valeur } })

const retirerJeton = (jeton: Jeton) => {
  const { [jeton]: _retire, ...reste } = props.reglages.palette
  emit('maj', { palette: reste })
}

/* ----------------------------------------------------------- calendriers */

let compteur = 0
const nouvelId = () => `cal-${Date.now().toString(36)}-${compteur++}`

const ajouterCalendrier = () =>
  emit('maj', {
    calendriers: [
      ...props.reglages.calendriers,
      { id: nouvelId(), nom: 'Nouveau calendrier', url: '', actif: true },
    ],
  })

const majCalendrier = (id: string, patch: Partial<Calendrier>) =>
  emit('maj', {
    calendriers: props.reglages.calendriers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
  })

const retirerCalendrier = (id: string) =>
  emit('maj', { calendriers: props.reglages.calendriers.filter((c) => c.id !== id) })

const champ =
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
              :class="reglages.theme === t ? 'bg-actif' : 'hover:bg-survol'"
              @click="poser('theme', t)"
            >{{ LIBELLE_THEME[t] }}</button>
          </div>
        </div>

        <div v-if="reglages.theme === 'custom'" class="mb-3 rounded-lg border border-bordure p-3">
          <div class="mb-2 flex items-center justify-between gap-4">
            <label class="text-sm">Palette de départ</label>
            <div class="flex rounded-md border border-forte">
              <button
                v-for="b in (['clair', 'sombre'] as const)"
                :key="b"
                class="px-3 py-1 text-sm first:rounded-l-md last:rounded-r-md"
                :class="reglages.baseCustom === b ? 'bg-actif' : 'hover:bg-survol'"
                @click="poser('baseCustom', b)"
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
                :disabled="!reglages.palette[j]"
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
              :value="reglages.accent"
              class="h-8 w-12 cursor-pointer rounded border border-forte bg-transparent"
              @input="poser('accent', ($event.target as HTMLInputElement).value)"
            />
            <button
              class="text-xs text-doux underline-offset-2 hover:underline"
              @click="poser('accent', DEFAUTS.accent)"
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

          <div v-for="r in ROLES" :key="r.cle" class="mb-2 last:mb-0">
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <span class="block text-sm">{{ r.libelle }}</span>
                <span class="block text-xs text-doux">{{ r.aide }}</span>
              </div>
              <select
                :class="champ"
                :value="reglages.polices[r.cle]"
                @change="poserPolice(r.cle, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="p in POLICES[r.cle]" :key="p.cle" :value="p.cle">
                  {{ p.nom }}
                </option>
                <option :value="PERSONNALISE">Personnalisée…</option>
              </select>
            </div>
            <input
              v-if="reglages.polices[r.cle] === PERSONNALISE"
              type="text"
              :class="`${champ} mt-1.5 w-full`"
              :style="{ fontFamily: `var(--police-${r.cle})` }"
              placeholder="Nom exact, par exemple Berkeley Mono"
              :value="reglages.policesPerso[r.cle]"
              @change="poserPolicePerso(r.cle, ($event.target as HTMLInputElement).value)"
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
              :value="reglages.tailleTexte"
              @input="poser('tailleTexte', Number(($event.target as HTMLInputElement).value))"
            />
            <span class="w-14 text-right text-sm tabular-nums text-doux">
              {{ reglages.tailleTexte }}px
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
              :value="reglages.largeurTexte || DEFAUTS.largeurTexte"
              :disabled="!reglages.largeurTexte"
              class="disabled:opacity-40"
              @input="poser('largeurTexte', Number(($event.target as HTMLInputElement).value))"
            />
            <button
              class="rounded-md border border-forte px-2 py-0.5 text-xs"
              :class="!reglages.largeurTexte ? 'bg-actif' : 'hover:bg-survol'"
              title="Occuper toute la largeur disponible"
              @click="poser('largeurTexte', reglages.largeurTexte ? 0 : DEFAUTS.largeurTexte)"
            >full</button>
            <span class="w-14 text-right text-sm tabular-nums text-doux">
              {{ reglages.largeurTexte ? `${reglages.largeurTexte}px` : '100 %' }}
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
              :checked="reglages.audio"
              @change="poser('audio', ($event.target as HTMLInputElement).checked)"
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
              :checked="reglages.transcription"
              @change="poser('transcription', ($event.target as HTMLInputElement).checked)"
            />
          </label>

          <div v-if="reglages.transcription" class="mt-3 border-t border-bordure pt-3">
            <div class="mb-2 flex items-center justify-between gap-4">
              <label class="text-sm">Langue</label>
              <select
                :class="champ"
                :value="reglages.langueTranscription"
                @change="poser('langueTranscription', ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="l in LANGUES" :key="l" :value="l">{{ LIBELLE_LANGUE[l] }}</option>
              </select>
            </div>
            <label class="mb-1 block text-sm">Modèle whisper</label>
            <input
              type="text"
              :class="`${champ} w-full font-mono text-xs`"
              :value="reglages.modeleWhisper"
              placeholder="~/.cache/whisper/ggml-large-v3-turbo.bin"
              @change="poser('modeleWhisper', ($event.target as HTMLInputElement).value)"
            />
            <p class="mt-1 text-xs text-doux">
              Vide : <code>~/.cache/whisper/ggml-tiny.bin</code>
            </p>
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
              :checked="reglages.extraction"
              @change="poser('extraction', ($event.target as HTMLInputElement).checked)"
            />
          </label>

          <div v-if="reglages.extraction" class="mt-3 border-t border-bordure pt-3">
            <div class="mb-2 flex items-center justify-between gap-4">
              <label class="text-sm">Moteur par défaut</label>
              <select
                :class="champ"
                :value="reglages.moteurExtraction"
                @change="poser('moteurExtraction', ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="m in MOTEURS" :key="m" :value="m">{{ LIBELLE_MOTEUR[m] }}</option>
              </select>
            </div>
            <div class="flex items-center justify-between gap-4">
              <label class="text-sm">Modèle Ollama</label>
              <input
                type="text"
                :class="`${champ} w-44 font-mono text-xs`"
                :value="reglages.modeleOllama"
                @change="poser('modeleOllama', ($event.target as HTMLInputElement).value)"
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
              :checked="reglages.cellules"
              @change="poser('cellules', ($event.target as HTMLInputElement).checked)"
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
              :checked="reglages.blocsHub"
              @change="poser('blocsHub', ($event.target as HTMLInputElement).checked)"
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
              :checked="reglages.diagrammes"
              @change="poser('diagrammes', ($event.target as HTMLInputElement).checked)"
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
              :checked="reglages.rechercheSemantique"
              @change="poser('rechercheSemantique', ($event.target as HTMLInputElement).checked)"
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
              :checked="reglages.raccourcisVscode"
              @change="poser('raccourcisVscode', ($event.target as HTMLInputElement).checked)"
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
              :checked="reglages.captureRapide"
              @change="poser('captureRapide', ($event.target as HTMLInputElement).checked)"
            />
          </label>

          <div
            v-if="reglages.captureRapide"
            class="mt-3 flex items-center justify-between gap-4 border-t border-bordure pt-3"
          >
            <div>
              <label class="text-sm">Raccourci</label>
              <p class="text-xs text-doux">Format Tauri, par exemple <code>Alt+Space</code>.</p>
            </div>
            <input
              type="text"
              :class="`${champ} w-56 font-mono text-xs`"
              :value="reglages.raccourciCapture"
              @change="poser('raccourciCapture', ($event.target as HTMLInputElement).value)"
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

          <div v-for="c in reglages.calendriers" :key="c.id" class="mb-2">
            <div class="mb-1 flex items-center gap-2">
              <input
                type="checkbox"
                :checked="c.actif"
                :title="c.actif ? 'Affiché dans l\'agenda' : 'Masqué'"
                @change="majCalendrier(c.id, { actif: ($event.target as HTMLInputElement).checked })"
              />
              <input
                type="text"
                :value="c.nom"
                placeholder="Nom"
                :class="`${champ} min-w-0 flex-1`"
                @change="majCalendrier(c.id, { nom: ($event.target as HTMLInputElement).value })"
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
              :class="`${champ} w-full font-mono text-xs`"
              @change="majCalendrier(c.id, { url: ($event.target as HTMLInputElement).value })"
            />
          </div>

          <button
            class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
            @click="ajouterCalendrier"
          >+ Ajouter un calendrier</button>
        </div>
      </section>

      <!-- ======================================================== général -->
      <section class="px-5 py-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">Général</h3>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label class="text-sm">Mode d'ouverture d'une note</label>
          <select
            :class="champ"
            :value="reglages.modeNoteDefaut"
            @change="poser('modeNoteDefaut', ($event.target as HTMLSelectElement).value)"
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
            :class="champ"
            :value="reglages.editeurCode"
            @change="poser('editeurCode', ($event.target as HTMLSelectElement).value)"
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
              :class="`${champ} w-20`"
              :value="reglages.seuilDormant"
              @change="poser('seuilDormant', Number(($event.target as HTMLInputElement).value))"
            />
            <span class="text-sm text-doux">jours</span>
          </div>
        </div>
      </section>

      <footer class="border-t border-bordure px-5 py-3">
        <button
          class="text-sm text-doux underline-offset-2 hover:underline"
          @click="emit('reinitialiser')"
        >Tout réinitialiser</button>
      </footer>
    </div>
  </div>
</template>
