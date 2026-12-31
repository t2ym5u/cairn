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
import { type Entity, isProject, type Project } from '../../api'
import { useT } from '../../ui-api'
import { toSettle, review, type Step, NO_FOLLOW_UP } from '../domain/review'

const props = defineProps<{
  entities: Entity[]
  dormantThreshold: number
  projectLimit: number
  /** ISO day of the last review, empty if there has never been one. */
  last: string
}>()
const emit = defineEmits<{
  /** Applies a patch to one entity. */
  regler: [id: string, patch: Record<string, unknown>]
  choose: [id: string]
  terminer: []
}>()

const t = useT()

const groupes = computed(() =>
  review(props.entities, {
    dormantThreshold: props.dormantThreshold,
    projectLimit: props.projectLimit,
  }),
)

const step = ref(0)
const current = computed(
  () => groupes.value[Math.min(step.value, groupes.value.length - 1)],
)
const finished = computed(() => !groupes.value.length)

const projets = computed(() =>
  props.entities
    .filter(isProject)
    .filter((p: Project) => p.status === 'actif')
    .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
)

/** Today, as the vault writes dates. */
const aujourdhui = () => new Date().toISOString().slice(0, 10)

const inAWeek = () => {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

/** Which actions a step offers. The vocabulary of each question. */
const champ =
  'rounded border border-forte bg-transparent px-1.5 py-0.5 text-xs outline-none'
const button = 'rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol'

function next() {
  if (step.value < groupes.value.length - 1) step.value++
}
function previousOne() {
  if (step.value > 0) step.value--
}

const labelOf = (e: Step) => t(`review.etape.${e}`)
</script>

<template>
  <div class="mx-auto max-w-3xl px-8 py-6">
    <header class="mb-5">
      <h1 class="text-xl font-semibold">{{ t('review.title') }}</h1>
      <p class="mt-1 max-w-prose text-sm text-doux">{{ t('review.intro') }}</p>
    </header>

    <!-- --------------------------------------------------- nothing to do -->
    <section v-if="finished" class="rounded-lg border border-bordure p-6 text-center">
      <p class="text-sm font-medium">{{ t('review.nothingToSettle') }}</p>
      <p class="mt-1 text-xs text-doux">{{ t('review.nothingToSettleHint') }}</p>
      <button
        type="button"
        class="mt-4 rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90"
        @click="emit('terminer')"
      >
        {{ t('review.finish') }}
      </button>
    </section>

    <template v-else>
      <!-- The counter: it is what makes the thing finishable. -->
      <div class="mb-3 flex items-baseline gap-3">
        <span class="text-xs font-semibold uppercase tracking-wide text-doux">
          {{ t('review.progress', { n: step + 1, total: groupes.length }) }}
        </span>
        <span class="ml-auto text-xs tabular-nums text-faible">
          {{ t('review.leftToSettle', { n: toSettle(groupes) }) }}
        </span>
      </div>

      <section class="rounded-lg border border-bordure p-4">
        <h2 class="text-sm font-medium">{{ labelOf(current.step) }}</h2>
        <p class="mb-3 text-xs text-doux">{{ t(`review.aide.${current.step}`) }}</p>

        <ul class="mb-4 divide-y divide-douce">
          <li v-for="e in current.entities" :key="e.id" class="py-2">
            <button
              type="button"
              class="mb-1 block w-full truncate text-left text-sm hover:underline"
              :title="e.id"
              @click="emit('choose', e.id)"
            >
              {{ e.title }}
            </button>

            <!-- The possible answers, specific to the question asked. -->
            <div class="flex flex-wrap items-center gap-1.5">
              <template v-if="current.step === 'inbox'">
                <button
                  type="button"
                  :class="button"
                  @click="
                    emit('regler', e.id, { type: 'action', status: 'a-faire', tags: [] })
                  "
                >
                  {{ t('review.toAction') }}
                </button>
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { tags: [] })"
                >
                  {{ t('review.keepAsNote') }}
                </button>
              </template>

              <template v-if="current.step === 'orphans' || current.step === 'inbox'">
                <select
                  :class="champ"
                  value=""
                  @change="
                    emit('regler', e.id, {
                      project: ($event.target as HTMLSelectElement).value,
                    })
                  "
                >
                  <option value="">{{ t('review.attachTo') }}</option>
                  <option v-for="p in projets" :key="p.id" :value="p.id">
                    {{ p.title }}
                  </option>
                </select>
              </template>

              <template v-if="current.step === 'sansEcheance'">
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { due: aujourdhui() })"
                >
                  {{ t('review.today') }}
                </button>
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { due: inAWeek() })"
                >
                  {{ t('review.thisWeek') }}
                </button>
                <input
                  type="date"
                  :class="champ"
                  @change="
                    emit('regler', e.id, {
                      due: ($event.target as HTMLInputElement).value,
                    })
                  "
                >
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { status: 'annule' })"
                >
                  {{ t('review.drop') }}
                </button>
              </template>

              <template v-if="current.step === 'attente'">
                <span
                  v-if="(e as { attendDe?: string }).attendDe"
                  class="text-xs text-doux"
                >
                  {{ (e as { attendDe?: string }).attendDe }}
                </span>
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { status: 'a-faire' })"
                >
                  {{ t('review.takeBack') }}
                </button>
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { status: 'fait' })"
                >
                  {{ t('review.settled') }}
                </button>
              </template>

              <!--
                The meeting opens from its title, to draw an action out of it;
                or one says there was nothing to draw, and the tag keeps it out
                of the next review.
              -->
              <template v-if="current.step === 'reunionsSansSuite'">
                <button type="button" :class="button" @click="emit('choose', e.id)">
                  {{ t('review.openMeeting') }}
                </button>
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { tags: [...e.tags, NO_FOLLOW_UP] })"
                >
                  {{ t('review.nothingToDo') }}
                </button>
              </template>

              <template
                v-if="current.step === 'dormants' || current.step === 'tropDeProjets'"
              >
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { status: 'en-pause' })"
                >
                  {{ t('review.pause') }}
                </button>
                <button
                  type="button"
                  :class="button"
                  @click="emit('regler', e.id, { status: 'termine' })"
                >
                  {{ t('review.close') }}
                </button>
                <button
                  type="button"
                  v-if="current.step === 'dormants'"
                  :class="button"
                  @click="emit('regler', e.id, { modified: new Date().toISOString() })"
                >
                  {{ t('review.backOnIt') }}
                </button>
              </template>
            </div>
          </li>
        </ul>

        <div class="flex items-center gap-2">
          <button type="button" v-if="step > 0" :class="button" @click="previousOne">
            {{ t('review.previous') }}
          </button>
          <button
            type="button"
            v-if="step < groupes.length - 1"
            class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90"
            @click="next"
          >
            {{ t('review.next') }}
          </button>
          <button
            type="button"
            v-else
            class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90"
            @click="emit('terminer')"
          >
            {{ t('review.finish') }}
          </button>
          <span v-if="last" class="ml-auto text-xs text-faible">
            {{ t('review.last', { date: last }) }}
          </span>
        </div>
      </section>
    </template>
  </div>
</template>
