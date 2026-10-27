<script setup lang="ts">
/**
 * First run: choosing a vault, and making sense of what is in it.
 *
 * Three steps, and the second only exists when there is something to migrate.
 * Since ADR-0014 dropped Obsidian, opening an existing vault is a migration —
 * and the hard part is not the files but their **absence of type**: four years
 * of notes arrive as a wall of orphans, which is the scatter this product
 * exists to fight.
 *
 * Everything here **proposes**. Guessing wrong on someone's archive is not a
 * mistake they can walk back from the interface, and a migration that
 * surprises you is one you undo by deleting the application.
 */
import { computed, ref } from 'vue'
import {
  limiteDeDepart,
  proposer,
  relever,
  type NoteBrute,
  type Proposition,
} from '../domain/import'
import logo from '../assets/cairn.svg?raw'
import { useT } from './i18n-context'

const props = defineProps<{
  native: boolean
  /** Raw notes of the chosen vault, read before anything is written. */
  notes: NoteBrute[]
  /** Set once a folder has been chosen. */
  chemin: string
  /** True while the vault is being read. */
  chargement: boolean
}>()
const emit = defineEmits<{
  ouvrirExistant: []
  creerNouveau: []
  /** Creates a vault full of invented data, to try the application out. */
  creerDemo: []
  /** Applies the accepted proposals, then the chosen limits. */
  terminer: [propositions: Proposition[], limite: number, cadence: number]
  annuler: []
}>()

const t = useT()

const etape = ref<1 | 2 | 3>(1)
const details = ref(false)

const releve = computed(() => relever(props.notes))
const propositions = computed(() => proposer(props.notes))
const retenues = ref<Set<string> | null>(null)

/** Everything is accepted by default; unticking is the deliberate act. */
const estRetenue = (p: Proposition) =>
  retenues.value === null ? true : retenues.value.has(p.id)

function basculer(p: Proposition) {
  const s = new Set(retenues.value ?? propositions.value.map((x) => x.id))
  if (s.has(p.id)) s.delete(p.id)
  else s.add(p.id)
  retenues.value = s
}

const acceptees = computed(() => propositions.value.filter(estRetenue))

const projets = computed(() => acceptees.value.filter((p) => p.type === 'projet').length)

const limite = ref(5)
const cadence = ref(7)

/** A vault with nothing in it skips the migration step: there is nothing to migrate. */
function suivante() {
  if (etape.value === 1) {
    limite.value = limiteDeDepart(projets.value)
    etape.value = propositions.value.length ? 2 : 3
  } else if (etape.value === 2) {
    limite.value = limiteDeDepart(projets.value)
    etape.value = 3
  }
}

const nom = (id: string) => id.split('/').pop()?.replace(/\.md$/i, '') ?? id

const bouton =
  'rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90'
const secondaire = 'rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol'
</script>

<template>
  <div class="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-8 py-12">
    <!-- v-html : le logo, un SVG à nous, inclus à la compilation -->
    <span class="mb-5 block h-10 w-10 text-texte" v-html="logo" />

    <!-- =============================================== choix du coffre -->
    <template v-if="!chemin">
      <h1 class="text-2xl font-semibold">{{ t('onboarding.titre') }}</h1>
      <p class="mt-2 max-w-prose text-sm text-doux">{{ t('onboarding.intro') }}</p>

      <div v-if="!native" class="mt-6 rounded-lg border border-warning-bordure bg-warning-fond p-4">
        <p class="text-sm text-warning">{{ t('onboarding.navigateur') }}</p>
      </div>

      <div v-else class="mt-8 grid gap-4 sm:grid-cols-2">
        <button
          class="rounded-lg border border-bordure bg-surface p-5 text-left hover:bg-survol"
          @click="emit('ouvrirExistant')"
        >
          <span class="block text-sm font-medium">{{ t('onboarding.ouvrir') }}</span>
          <span class="mt-1 block text-xs text-doux">{{ t('onboarding.ouvrirAide') }}</span>
        </button>
        <button
          class="rounded-lg border border-bordure bg-surface p-5 text-left hover:bg-survol"
          @click="emit('creerNouveau')"
        >
          <span class="block text-sm font-medium">{{ t('onboarding.creer') }}</span>
          <span class="mt-1 block text-xs text-doux">{{ t('onboarding.creerAide') }}</span>
        </button>
      </div>

      <!--
        En retrait des deux vrais chemins : un coffre de démonstration n'est
        pas un départ, c'est une visite. Le proposer à égalité inviterait à y
        ranger de vraies notes, qu'il faudrait ensuite démêler des fausses.
      -->
      <button
        class="mt-4 self-start text-left text-xs text-doux hover:text-texte"
        @click="emit('creerDemo')"
      >
        <span class="font-medium underline underline-offset-2">{{ t('onboarding.demo') }}</span>
        <span class="mt-0.5 block max-w-prose">{{ t('onboarding.demoAide') }}</span>
      </button>

      <button
        v-if="native"
        class="mt-6 self-start text-xs text-doux underline-offset-2 hover:underline"
        @click="details = !details"
      >
        {{ details ? t('onboarding.masquer') : t('onboarding.queVaEcrire') }}
      </button>

      <div v-if="details && native" class="mt-3 rounded-lg border border-bordure p-4 text-sm">
        <p class="text-doux">{{ t('onboarding.ecrituresIntro') }}</p>
        <ul class="mt-2 space-y-1 text-xs text-doux">
          <li>{{ t('onboarding.ecriture1') }}</li>
          <li>{{ t('onboarding.ecriture2') }}</li>
          <li>{{ t('onboarding.ecriture3') }}</li>
          <li>{{ t('onboarding.ecriture4') }}</li>
        </ul>
        <!-- v-html : message du catalogue : notre texte -->
        <p class="mt-3 text-xs text-doux" v-html="t('onboarding.git')" />
      </div>
    </template>

    <!-- ================================================= ce qu'on a trouvé -->
    <template v-else-if="etape === 1">
      <h1 class="text-2xl font-semibold">{{ t('onboarding.trouve') }}</h1>
      <p class="mt-1 font-mono text-xs text-faible">{{ chemin }}</p>

      <p v-if="chargement" class="mt-6 text-sm text-doux">{{ t('onboarding.lecture') }}</p>

      <template v-else>
        <p class="mt-4 text-sm">{{ t('onboarding.notesTrouvees', { n: releve.total }) }}</p>

        <dl class="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div v-if="releve.deja" class="rounded-lg border border-bordure p-3">
            <dt class="text-xs text-doux">{{ t('onboarding.dejaTypees') }}</dt>
            <dd class="text-lg tabular-nums">{{ releve.deja }}</dd>
          </div>
          <div v-if="releve.avecTaches" class="rounded-lg border border-bordure p-3">
            <dt class="text-xs text-doux">{{ t('onboarding.avecTaches') }}</dt>
            <dd class="text-lg tabular-nums">{{ releve.avecTaches }}</dd>
          </div>
        </dl>

        <div v-if="releve.dossiers.length" class="mt-4">
          <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-doux">
            {{ t('onboarding.dossiers') }}
          </p>
          <p class="text-sm text-doux">
            {{ releve.dossiers.slice(0, 8).map((d) => `${d.nom} (${d.notes})`).join(' · ') }}
          </p>
        </div>

        <div v-if="releve.tags.length" class="mt-3">
          <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-doux">
            {{ t('onboarding.tags') }}
          </p>
          <p class="text-sm text-doux">
            {{ releve.tags.slice(0, 10).map((t_) => `#${t_.tag}`).join(' · ') }}
          </p>
        </div>

        <div class="mt-6 flex items-center gap-2">
          <button :class="bouton" @click="suivante">{{ t('onboarding.suivant') }}</button>
          <button :class="secondaire" @click="emit('annuler')">
            {{ t('onboarding.changerDeCoffre') }}
          </button>
        </div>
      </template>
    </template>

    <!-- ===================================================== les types -->
    <template v-else-if="etape === 2">
      <h1 class="text-2xl font-semibold">{{ t('onboarding.typer') }}</h1>
      <p class="mt-2 max-w-prose text-sm text-doux">{{ t('onboarding.typerAide') }}</p>

      <ul class="mt-5 max-h-80 divide-y divide-douce overflow-y-auto rounded-lg border border-bordure">
        <li v-for="p in propositions" :key="p.id">
          <label class="flex cursor-pointer items-baseline gap-2 px-3 py-2 hover:bg-survol">
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="estRetenue(p)"
              @change="basculer(p)"
            />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm">{{ nom(p.id) }}</span>
              <span class="block truncate text-xs text-faible">
                {{ t(`type.${p.type}`) }} — {{ t(p.motif, { n: p.nombre ?? 0 }) }}
              </span>
            </span>
          </label>
        </li>
      </ul>

      <div class="mt-5 flex items-center gap-2">
        <button :class="bouton" @click="suivante">
          {{ t('onboarding.typerRetenues', { n: acceptees.length }) }}
        </button>
        <button :class="secondaire" @click="retenues = new Set()">
          {{ t('onboarding.toutDecocher') }}
        </button>
      </div>
    </template>

    <!-- ================================================= tes limites -->
    <template v-else>
      <h1 class="text-2xl font-semibold">{{ t('onboarding.limites') }}</h1>
      <p class="mt-2 max-w-prose text-sm text-doux">{{ t('onboarding.limitesAide') }}</p>

      <div class="mt-5 space-y-4 rounded-lg border border-bordure p-4">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <label class="text-sm">{{ t('onboarding.limiteProjets') }}</label>
            <p class="text-xs text-doux">
              {{ projets ? t('onboarding.limiteContexte', { n: projets }) : t('onboarding.limiteVide') }}
            </p>
          </div>
          <input
            v-model.number="limite"
            type="number"
            min="1"
            max="50"
            class="w-20 shrink-0 rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus"
          />
        </div>

        <div class="flex items-center justify-between gap-4">
          <label class="text-sm">{{ t('onboarding.cadence') }}</label>
          <div class="flex items-center gap-2">
            <input
              v-model.number="cadence"
              type="number"
              min="1"
              max="90"
              class="w-20 rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus"
            />
            <span class="text-sm text-doux">{{ t('onboarding.jours') }}</span>
          </div>
        </div>
      </div>

      <button
        :class="`${bouton} mt-6 self-start`"
        @click="emit('terminer', acceptees, limite, cadence)"
      >
        {{ t('onboarding.commencer') }}
      </button>
    </template>
  </div>
</template>
