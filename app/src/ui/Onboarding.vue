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
  startingLimit,
  propose,
  survey,
  type RawNote,
  type Proposal,
} from '../domain/import'
import logo from '../assets/cairn.svg?raw'
import { useT } from './i18n-context'

const props = defineProps<{
  native: boolean
  /** Raw notes of the chosen vault, read before anything is written. */
  notes: RawNote[]
  /** Set once a folder has been chosen. */
  path: string
  /** True while the vault is being read. */
  loading: boolean
}>()
const emit = defineEmits<{
  openExisting: []
  createNew: []
  /** Creates a vault full of invented data, to try the application out. */
  createDemo: []
  /** Applies the accepted proposals, then the chosen limits. */
  terminer: [propositions: Proposal[], limite: number, cadence: number]
  cancel: []
}>()

const t = useT()

const step = ref<1 | 2 | 3>(1)
const details = ref(false)

const releve = computed(() => survey(props.notes))
const propositions = computed(() => propose(props.notes))
const keptOnes = ref<Set<string> | null>(null)

/** Everything is accepted by default; unticking is the deliberate act. */
const isKept = (p: Proposal) =>
  keptOnes.value === null ? true : keptOnes.value.has(p.id)

function toggle(p: Proposal) {
  const s = new Set(keptOnes.value ?? propositions.value.map((x) => x.id))
  if (s.has(p.id)) s.delete(p.id)
  else s.add(p.id)
  keptOnes.value = s
}

const acceptees = computed(() => propositions.value.filter(isKept))

const projets = computed(() => acceptees.value.filter((p) => p.type === 'projet').length)

const limite = ref(5)
const cadence = ref(7)

/** A vault with nothing in it skips the migration step: there is nothing to migrate. */
function next() {
  if (step.value === 1) {
    limite.value = startingLimit(projets.value)
    step.value = propositions.value.length ? 2 : 3
  } else if (step.value === 2) {
    limite.value = startingLimit(projets.value)
    step.value = 3
  }
}

const name = (id: string) => id.split('/').pop()?.replace(/\.md$/i, '') ?? id

const button =
  'rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90'
const secondary = 'rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol'
</script>

<template>
  <div class="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-8 py-12">
    <!-- v-html: the logo, an SVG of ours, inlined at build time -->
    <span class="mb-5 block h-10 w-10 text-texte" v-html="logo" />

    <!-- =============================================== choix du coffre -->
    <template v-if="!path">
      <h1 class="text-2xl font-semibold">{{ t('onboarding.title') }}</h1>
      <p class="mt-2 max-w-prose text-sm text-doux">{{ t('onboarding.intro') }}</p>

      <div
        v-if="!native"
        class="mt-6 rounded-lg border border-warning-bordure bg-warning-fond p-4"
      >
        <p class="text-sm text-warning">{{ t('onboarding.browser') }}</p>
      </div>

      <div v-else class="mt-8 grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          class="rounded-lg border border-bordure bg-surface p-5 text-left hover:bg-survol"
          @click="emit('openExisting')"
        >
          <span class="block text-sm font-medium">{{ t('onboarding.open') }}</span>
          <span class="mt-1 block text-xs text-doux">{{ t('onboarding.openHint') }}</span>
        </button>
        <button
          type="button"
          class="rounded-lg border border-bordure bg-surface p-5 text-left hover:bg-survol"
          @click="emit('createNew')"
        >
          <span class="block text-sm font-medium">{{ t('onboarding.create') }}</span>
          <span class="mt-1 block text-xs text-doux">{{
            t('onboarding.createHint')
          }}</span>
        </button>
      </div>

      <!--
        Set back from the two real paths: a demonstration vault is not a
        start, it is a visit. Offering it as an equal would invite real notes
        into it, which would then have to be untangled from the fake ones.
      -->
      <button
        type="button"
        class="mt-4 self-start text-left text-xs text-doux hover:text-texte"
        @click="emit('createDemo')"
      >
        <span class="font-medium underline underline-offset-2">{{
          t('onboarding.demo')
        }}</span>
        <span class="mt-0.5 block max-w-prose">{{ t('onboarding.demoHint') }}</span>
      </button>

      <button
        type="button"
        v-if="native"
        class="mt-6 self-start text-xs text-doux underline-offset-2 hover:underline"
        @click="details = !details"
      >
        {{ details ? t('onboarding.hide') : t('onboarding.whatWillBeWritten') }}
      </button>

      <div
        v-if="details && native"
        class="mt-3 rounded-lg border border-bordure p-4 text-sm"
      >
        <p class="text-doux">{{ t('onboarding.writesIntro') }}</p>
        <ul class="mt-2 space-y-1 text-xs text-doux">
          <li>{{ t('onboarding.write1') }}</li>
          <li>{{ t('onboarding.write2') }}</li>
          <li>{{ t('onboarding.write3') }}</li>
          <li>{{ t('onboarding.write4') }}</li>
        </ul>
        <!-- v-html : message du catalogue : notre texte -->
        <p class="mt-3 text-xs text-doux" v-html="t('onboarding.git')" />
      </div>
    </template>

    <!-- ==================================================== what we found -->
    <template v-else-if="step === 1">
      <h1 class="text-2xl font-semibold">{{ t('onboarding.found') }}</h1>
      <p class="mt-1 font-mono text-xs text-faible">{{ path }}</p>

      <p v-if="loading" class="mt-6 text-sm text-doux">{{ t('onboarding.reading') }}</p>

      <template v-else>
        <p class="mt-4 text-sm">{{ t('onboarding.notesFound', { n: releve.total }) }}</p>

        <dl class="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div v-if="releve.already" class="rounded-lg border border-bordure p-3">
            <dt class="text-xs text-doux">{{ t('onboarding.alreadyTyped') }}</dt>
            <dd class="text-lg tabular-nums">{{ releve.already }}</dd>
          </div>
          <div v-if="releve.withTasks" class="rounded-lg border border-bordure p-3">
            <dt class="text-xs text-doux">{{ t('onboarding.withTasks') }}</dt>
            <dd class="text-lg tabular-nums">{{ releve.withTasks }}</dd>
          </div>
        </dl>

        <div v-if="releve.folders.length" class="mt-4">
          <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-doux">
            {{ t('onboarding.folders') }}
          </p>
          <p class="text-sm text-doux">
            {{
              releve.folders
                .slice(0, 8)
                .map((d) => `${d.name} (${d.notes})`)
                .join(' · ')
            }}
          </p>
        </div>

        <div v-if="releve.tags.length" class="mt-3">
          <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-doux">
            {{ t('onboarding.tags') }}
          </p>
          <p class="text-sm text-doux">
            {{
              releve.tags
                .slice(0, 10)
                .map((t_) => `#${t_.tag}`)
                .join(' · ')
            }}
          </p>
        </div>

        <div class="mt-6 flex items-center gap-2">
          <button type="button" :class="button" @click="next">
            {{ t('onboarding.next') }}
          </button>
          <button type="button" :class="secondary" @click="emit('cancel')">
            {{ t('onboarding.chooseAnother') }}
          </button>
        </div>
      </template>
    </template>

    <!-- ===================================================== les types -->
    <template v-else-if="step === 2">
      <h1 class="text-2xl font-semibold">{{ t('onboarding.typing') }}</h1>
      <p class="mt-2 max-w-prose text-sm text-doux">{{ t('onboarding.typingHint') }}</p>

      <ul
        class="mt-5 max-h-80 divide-y divide-douce overflow-y-auto rounded-lg border border-bordure"
      >
        <li v-for="p in propositions" :key="p.id">
          <label
            class="flex cursor-pointer items-baseline gap-2 px-3 py-2 hover:bg-survol"
          >
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="isKept(p)"
              @change="toggle(p)"
            >
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm">{{ name(p.id) }}</span>
              <span class="block truncate text-xs text-faible">
                {{ t(`type.${p.type}`) }}
                — {{ t(p.pattern, { n: p.nombre ?? 0 }) }}
              </span>
            </span>
          </label>
        </li>
      </ul>

      <div class="mt-5 flex items-center gap-2">
        <button type="button" :class="button" @click="next">
          {{ t('onboarding.typeSelected', { n: acceptees.length }) }}
        </button>
        <button type="button" :class="secondary" @click="keptOnes = new Set()">
          {{ t('onboarding.untickAll') }}
        </button>
      </div>
    </template>

    <!-- ================================================= tes limites -->
    <template v-else>
      <h1 class="text-2xl font-semibold">{{ t('onboarding.limits') }}</h1>
      <p class="mt-2 max-w-prose text-sm text-doux">{{ t('onboarding.limitsHint') }}</p>

      <div class="mt-5 space-y-4 rounded-lg border border-bordure p-4">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <label for="onboarding-projectLimit" class="text-sm">{{
              t('onboarding.projectLimit')
            }}</label>
            <p class="text-xs text-doux">
              {{
                projets
                  ? t('onboarding.limitContext', { n: projets })
                  : t('onboarding.limitEmpty')
              }}
            </p>
          </div>
          <input
            id="onboarding-projectLimit"
            v-model.number="limite"
            type="number"
            min="1"
            max="50"
            class="w-20 shrink-0 rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus"
          >
        </div>

        <div class="flex items-center justify-between gap-4">
          <label for="onboarding-cadence" class="text-sm">{{
            t('onboarding.cadence')
          }}</label>
          <div class="flex items-center gap-2">
            <input
              id="onboarding-cadence"
              v-model.number="cadence"
              type="number"
              min="1"
              max="90"
              class="w-20 rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus"
            >
            <span class="text-sm text-doux">{{ t('onboarding.days') }}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        :class="`${button} mt-6 self-start`"
        @click="emit('terminer', acceptees, limite, cadence)"
      >
        {{ t('onboarding.start') }}
      </button>
    </template>
  </div>
</template>
