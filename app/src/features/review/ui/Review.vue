<script setup lang="ts">
/**
 * The review, one step at a time.
 *
 * One step is shown at a time, deliberately: the whole list at once is a
 * dashboard, and a dashboard is what has been failing to change anything.
 * Seeing « 1 of 5 » and a count that falls is what makes the thing finishable.
 *
 * Every item is settled **here** — a date, a project, a status. Navigating
 * away to settle one loses the thread, and the thread is the value.
 */
import { computed, ref } from 'vue'
import type { Entity, Project } from '../../../domain/types'
import { isProject } from '../../../domain/types'
import { useT } from '../../../ui/i18n-context'
import { aRegler, revue, type Etape } from '../domain/review'

const props = defineProps<{
  entities: Entity[]
  seuilDormant: number
  limiteProjets: number
  /** ISO day of the last review, empty if there has never been one. */
  derniere: string
}>()
const emit = defineEmits<{
  /** Applies a patch to one entity. */
  regler: [id: string, patch: Record<string, unknown>]
  choose: [id: string]
  terminer: []
}>()

const t = useT()

const groupes = computed(() =>
  revue(props.entities, {
    seuilDormant: props.seuilDormant,
    limiteProjets: props.limiteProjets,
  }),
)

const etape = ref(0)
const courant = computed(
  () => groupes.value[Math.min(etape.value, groupes.value.length - 1)],
)
const fini = computed(() => !groupes.value.length)

const projets = computed(() =>
  props.entities
    .filter(isProject)
    .filter((p: Project) => p.status === 'actif')
    .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
)

/** Today, as the vault writes dates. */
const aujourdhui = () => new Date().toISOString().slice(0, 10)

const dansUneSemaine = () => {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

/** Which actions a step offers. The vocabulary of each question. */
const champ =
  'rounded border border-forte bg-transparent px-1.5 py-0.5 text-xs outline-none'
const bouton = 'rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol'

function suivante() {
  if (etape.value < groupes.value.length - 1) etape.value++
}
function precedente() {
  if (etape.value > 0) etape.value--
}

const libelle = (e: Etape) => t(`review.etape.${e}`)
</script>

<template>
  <div class="mx-auto max-w-3xl px-8 py-6">
    <header class="mb-5">
      <h1 class="text-xl font-semibold">{{ t('review.titre') }}</h1>
      <p class="mt-1 max-w-prose text-sm text-doux">{{ t('review.intro') }}</p>
    </header>

    <!-- ------------------------------------------------------ rien à faire -->
    <section v-if="fini" class="rounded-lg border border-bordure p-6 text-center">
      <p class="text-sm font-medium">{{ t('review.rienARegler') }}</p>
      <p class="mt-1 text-xs text-doux">{{ t('review.rienARglerAide') }}</p>
      <button
        class="mt-4 rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90"
        @click="emit('terminer')"
      >
        {{ t('review.terminer') }}
      </button>
    </section>

    <template v-else>
      <!-- Le compteur : c'est lui qui rend la chose finissable. -->
      <div class="mb-3 flex items-baseline gap-3">
        <span class="text-xs font-semibold uppercase tracking-wide text-doux">
          {{ t('review.avancement', { n: etape + 1, total: groupes.length }) }}
        </span>
        <span class="ml-auto text-xs tabular-nums text-faible">
          {{ t('review.resteARegler', { n: aRegler(groupes) }) }}
        </span>
      </div>

      <section class="rounded-lg border border-bordure p-4">
        <h2 class="text-sm font-medium">{{ libelle(courant.etape) }}</h2>
        <p class="mb-3 text-xs text-doux">{{ t(`review.aide.${courant.etape}`) }}</p>

        <ul class="mb-4 divide-y divide-douce">
          <li v-for="e in courant.entities" :key="e.id" class="py-2">
            <button
              class="mb-1 block w-full truncate text-left text-sm hover:underline"
              :title="e.id"
              @click="emit('choose', e.id)"
            >
              {{ e.title }}
            </button>

            <!-- Les réponses possibles, propres à la question posée. -->
            <div class="flex flex-wrap items-center gap-1.5">
              <template v-if="courant.etape === 'inbox'">
                <button
                  :class="bouton"
                  @click="
                    emit('regler', e.id, { type: 'action', status: 'a-faire', tags: [] })
                  "
                >
                  {{ t('review.enAction') }}
                </button>
                <button :class="bouton" @click="emit('regler', e.id, { tags: [] })">
                  {{ t('review.garderEnNote') }}
                </button>
              </template>

              <template
                v-if="courant.etape === 'orphelines' || courant.etape === 'inbox'"
              >
                <select
                  :class="champ"
                  value=""
                  @change="
                    emit('regler', e.id, {
                      project: ($event.target as HTMLSelectElement).value,
                    })
                  "
                >
                  <option value="">{{ t('review.rattacherA') }}</option>
                  <option v-for="p in projets" :key="p.id" :value="p.id">
                    {{ p.title }}
                  </option>
                </select>
              </template>

              <template v-if="courant.etape === 'sansEcheance'">
                <button
                  :class="bouton"
                  @click="emit('regler', e.id, { due: aujourdhui() })"
                >
                  {{ t('review.aujourdhui') }}
                </button>
                <button
                  :class="bouton"
                  @click="emit('regler', e.id, { due: dansUneSemaine() })"
                >
                  {{ t('review.cetteSemaine') }}
                </button>
                <input
                  type="date"
                  :class="champ"
                  @change="
                    emit('regler', e.id, {
                      due: ($event.target as HTMLInputElement).value,
                    })
                  "
                />
                <button
                  :class="bouton"
                  @click="emit('regler', e.id, { status: 'annule' })"
                >
                  {{ t('review.abandonner') }}
                </button>
              </template>

              <template v-if="courant.etape === 'attente'">
                <span
                  v-if="(e as { attendDe?: string }).attendDe"
                  class="text-xs text-doux"
                >
                  {{ (e as { attendDe?: string }).attendDe }}
                </span>
                <button
                  :class="bouton"
                  @click="emit('regler', e.id, { status: 'a-faire' })"
                >
                  {{ t('review.reprendre') }}
                </button>
                <button :class="bouton" @click="emit('regler', e.id, { status: 'fait' })">
                  {{ t('review.regle') }}
                </button>
              </template>

              <template
                v-if="courant.etape === 'dormants' || courant.etape === 'tropDeProjets'"
              >
                <button
                  :class="bouton"
                  @click="emit('regler', e.id, { status: 'en-pause' })"
                >
                  {{ t('review.mettreEnPause') }}
                </button>
                <button
                  :class="bouton"
                  @click="emit('regler', e.id, { status: 'termine' })"
                >
                  {{ t('review.clore') }}
                </button>
                <button
                  v-if="courant.etape === 'dormants'"
                  :class="bouton"
                  @click="emit('regler', e.id, { modified: new Date().toISOString() })"
                >
                  {{ t('review.jeMyRemets') }}
                </button>
              </template>
            </div>
          </li>
        </ul>

        <div class="flex items-center gap-2">
          <button v-if="etape > 0" :class="bouton" @click="precedente">
            {{ t('review.precedente') }}
          </button>
          <button
            v-if="etape < groupes.length - 1"
            class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90"
            @click="suivante"
          >
            {{ t('review.suivante') }}
          </button>
          <button
            v-else
            class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90"
            @click="emit('terminer')"
          >
            {{ t('review.terminer') }}
          </button>
          <span v-if="derniere" class="ml-auto text-xs text-faible">
            {{ t('review.derniere', { date: derniere }) }}
          </span>
        </div>
      </section>
    </template>
  </div>
</template>
