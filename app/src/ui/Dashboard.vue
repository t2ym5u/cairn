<script setup lang="ts">
import { computed } from 'vue'
import {
  overdueActions,
  actionsWithoutDue,
  enAttente,
  byRequester,
  progressByProject,
  orphanNotes,
  dormantProjects,
  board,
} from '../domain/kpi'
import { projectHealth, type Health } from '../domain/health'
import type { Entity, Project } from '../domain/types'
import Liste from './List.vue'
import { useSettings } from './settings-context'
import { useToday } from './today-context'
import Tuile from './Tile.vue'
import { daysSince, reviewDue } from '../features/review/domain/review'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entities: Entity[] }>()

const attentes = computed(() => enAttente(props.entities))
const demandeurs = computed(() => byRequester(props.entities))

/** The dot's colour, from the theme: never a colour of its own. */
const HEALTH_DOT: Record<Health, string> = {
  rouge: 'bg-erreur',
  orange: 'bg-alerte',
  vert: 'bg-succes',
}

/**
 * A project's colour and, as its tooltip, the reasons for it — the colour
 * alone tells nobody what to do. Recomputed with the day, like the rest.
 */
function health(p: Project) {
  void today.value
  const h = projectHealth(p, props.entities, Date.now())
  if (!h) return null
  const reasons = h.reasons.map((r) => t(r.cle, r.params))
  return {
    dot: HEALTH_DOT[h.level],
    label: [t(`health.${h.level}`), ...reasons].join(' — '),
  }
}

/*
 * `today` is read on purpose, and it is the only reason these recompute.
 * `Date.now()` is not a dependency: left open, the board kept answering the
 * question it was asked the day it was opened.
 */
const reviewToDo = computed(() => {
  void today.value
  return reviewDue(
    settings.value.derniereRevue,
    settings.value.cadenceRevue,
    Date.now(),
    settings.value.cadenceRevueUnite,
  )
})
const emit = defineEmits<{ choose: [id: string]; review: [] }>()

const settings = useSettings()
const today = useToday()
const kpi = computed(() => {
  void today.value
  return board(props.entities, Date.now(), settings.value.dormantThreshold)
})
const progress = computed(() =>
  progressByProject(props.entities).filter((a) => a.project.status === 'actif'),
)
const dormantOnes = computed(() =>
  dormantProjects(props.entities, settings.value.dormantThreshold).map((d) => d.project),
)
</script>

<template>
  <div class="mx-auto max-w-4xl px-8 py-8">
    <h1 class="mb-5 text-xl font-semibold">{{ t('dashboard.title') }}</h1>

    <!--
      A missing review is an indicator (ADR-0014). At the top and not in a
      badge: a ritual nothing reminds you of is a ritual you stop performing,
      with nobody noticing.
    -->
    <button
      type="button"
      v-if="reviewToDo"
      class="mb-4 flex w-full items-baseline gap-3 rounded-lg border border-lien bg-lien-fond px-4 py-2.5 text-left hover:opacity-90"
      @click="emit('review')"
    >
      <span class="text-sm font-medium text-lien">{{ t('review.due') }}</span>
      <span class="text-xs text-doux">
        {{
          settings.derniereRevue
            ? t('review.dueSince', { n: daysSince(settings.derniereRevue) ?? 0 })
            : t('review.never')
        }}
      </span>
      <span class="ml-auto text-xs text-lien">→</span>
    </button>

    <slot />

    <div class="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <!--
        « Actionnables » comes first, deliberately: it is the only tile that
        answers a question — what can I do now — where the others count.
      -->
      <Tuile :label="t('dashboard.actionableActions')" :value="kpi.actionableActions" />
      <Tuile :label="t('dashboard.activeProjects')" :value="kpi.projetsActifs" />
      <Tuile :label="t('dashboard.openActions')" :value="kpi.actionsOuvertes" />
      <Tuile
        :label="t('dashboard.averageAge')"
        :value="kpi.meanAgeOfOpenActions"
        :unit="t('dashboard.dayUnit')"
      />
      <Tuile :label="t('dashboard.decisions')" :value="kpi.decisions" />
      <Tuile
        :label="t('dashboard.noDueDate')"
        :value="kpi.actionsWithoutDue"
        :warning="kpi.actionsWithoutDue > 0"
      />
      <Tuile
        :label="t('dashboard.overdue')"
        :value="kpi.overdueActions"
        :warning="kpi.overdueActions > 0"
      />
      <Tuile
        :label="t('dashboard.dormantProjects')"
        :value="kpi.dormantProjects"
        :warning="kpi.dormantProjects > 0"
      />
      <Tuile
        :label="t('dashboard.orphanNotes')"
        :value="kpi.orphanNotes"
        :warning="kpi.orphanNotes > 0"
      />
    </div>

    <section class="mb-6 rounded-lg border border-bordure bg-surface">
      <h2 class="border-b border-bordure px-4 py-2 text-sm font-semibold">
        {{ t('dashboard.activeProjectProgress') }}
      </h2>
      <p v-if="!progress.length" class="px-4 py-3 text-sm text-doux">
        {{ t('dashboard.noActiveProject') }}
      </p>
      <ul v-else class="divide-y divide-douce">
        <li v-for="a in progress" :key="a.project.id" class="px-4 py-3">
          <div class="flex items-baseline justify-between gap-4">
            <span class="flex min-w-0 items-baseline gap-2">
              <span
                v-if="health(a.project)"
                role="img"
                class="inline-block h-2 w-2 shrink-0 rounded-full"
                :class="health(a.project)!.dot"
                :title="health(a.project)!.label"
                :aria-label="health(a.project)!.label"
              />
              <button
                type="button"
                class="truncate text-left text-sm hover:underline"
                @click="emit('choose', a.project.id)"
              >
                {{ a.project.title }}
              </button>
            </span>
            <span class="text-xs tabular-nums text-doux">
              {{ a.ratio === null ? t('dashboard.noAction') : `${a.done}/${a.total}` }}
            </span>
          </div>
          <div
            class="mt-1.5 h-1.5 overflow-hidden rounded-full"
            :style="{ background: 'var(--viz-piste)' }"
          >
            <div
              class="h-full rounded-r-[4px] transition-[width]"
              :style="{
                width: `${(a.ratio ?? 0) * 100}%`,
                background: 'var(--viz-serie-1)',
              }"
            />
          </div>
        </li>
      </ul>
    </section>

    <!--
      Who blocks what. Grouped by person and not by action: the question one
      asks in front of this list is « whom must I chase », not « what is
      dragging on ».
    -->
    <section v-if="attentes.length" class="mb-6">
      <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-doux">
        {{ t('dashboard.waitingOn') }}
      </h2>
      <ul class="divide-y divide-douce rounded-lg border border-bordure">
        <li v-for="g in attentes" :key="g.qui || '__sans__'" class="px-4 py-2">
          <p class="mb-1 flex items-baseline gap-2 text-sm">
            <span :class="g.qui ? 'font-medium' : 'text-doux'">
              {{ g.qui || t('dashboard.nobodyNamed') }}
            </span>
            <span class="text-xs tabular-nums text-faible">{{ g.actions.length }}</span>
          </p>
          <button
            type="button"
            v-for="a in g.actions"
            :key="a.id"
            class="block w-full truncate rounded px-1 py-0.5 text-left text-sm text-doux hover:bg-survol"
            :title="a.title"
            @click="emit('choose', a.id)"
          >
            {{ a.title }}
          </button>
        </li>
      </ul>
    </section>

    <!--
      Who asked for what is still open. Grouped by asker: when two demands
      collide, the arbitration belongs to whoever made them.
    -->
    <section v-if="demandeurs.length" class="mb-6">
      <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-doux">
        {{ t('dashboard.requestedBy') }}
      </h2>
      <ul class="divide-y divide-douce rounded-lg border border-bordure">
        <li v-for="g in demandeurs" :key="g.qui" class="px-4 py-2">
          <p class="mb-1 flex items-baseline gap-2 text-sm">
            <span class="font-medium">{{ g.qui }}</span>
            <span class="text-xs tabular-nums text-faible">{{ g.actions.length }}</span>
          </p>
          <button
            type="button"
            v-for="a in g.actions"
            :key="a.id"
            class="block w-full truncate rounded px-1 py-0.5 text-left text-sm text-doux hover:bg-survol"
            :title="a.title"
            @click="emit('choose', a.id)"
          >
            {{ a.title }}
          </button>
        </li>
      </ul>
    </section>

    <div class="grid gap-4 sm:grid-cols-2">
      <Liste
        :title="t('dashboard.actionsWithoutDue')"
        :entities="actionsWithoutDue(entities)"
        :empty="t('dashboard.everythingDated')"
        @choose="emit('choose', $event)"
      />
      <Liste
        :title="t('dashboard.overdueActions')"
        :entities="overdueActions(entities)"
        :empty="t('dashboard.nothingOverdue')"
        @choose="emit('choose', $event)"
      />
      <Liste
        :title="t('dashboard.dormantProjects')"
        :entities="dormantOnes"
        :empty="t('dashboard.noDormantProject')"
        @choose="emit('choose', $event)"
      />
      <Liste
        :title="t('dashboard.orphanNotes')"
        :entities="orphanNotes(entities)"
        :empty="t('dashboard.everyNoteAttached')"
        @choose="emit('choose', $event)"
      />
    </div>
  </div>
</template>
