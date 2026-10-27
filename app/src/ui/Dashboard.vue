<script setup lang="ts">
import { computed } from 'vue'
import {
  overdueActions,
  actionsWithoutDue,
  enAttente,
  progressByProject,
  orphanNotes,
  dormantProjects,
  tableau,
} from '../domain/kpi'
import type { Entity } from '../domain/types'
import Liste from './List.vue'
import { useReglages } from './settings-context'
import Tuile from './Tile.vue'
import { joursDepuis, revueDue } from '../features/review/domain/review'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entities: Entity[] }>()

const attentes = computed(() => enAttente(props.entities))

const revueAFaire = computed(() =>
  revueDue(settings.value.derniereRevue, settings.value.cadenceRevue),
)
const emit = defineEmits<{ choose: [id: string]; revue: [] }>()

const settings = useReglages()
const kpi = computed(() =>
  tableau(props.entities, Date.now(), settings.value.seuilDormant),
)
const progress = computed(() =>
  progressByProject(props.entities).filter((a) => a.project.status === 'actif'),
)
const dormants = computed(() =>
  dormantProjects(props.entities, settings.value.seuilDormant).map((d) => d.project),
)
</script>

<template>
  <div class="mx-auto max-w-4xl px-8 py-8">
    <h1 class="mb-5 text-xl font-semibold">{{ t('dashboard.tableauDeBord') }}</h1>

    <!--
      L'absence de revue est un indicateur (ADR-0014). En tête et non en
      pastille : un rituel que rien ne rappelle est un rituel qu'on cesse de
      faire, sans que personne ne le remarque.
    -->
    <button
      v-if="revueAFaire"
      class="mb-4 flex w-full items-baseline gap-3 rounded-lg border border-lien bg-lien-fond px-4 py-2.5 text-left hover:opacity-90"
      @click="emit('revue')"
    >
      <span class="text-sm font-medium text-lien">{{ t('review.due') }}</span>
      <span class="text-xs text-doux">
        {{
          settings.derniereRevue
            ? t('review.dueDepuis', { n: joursDepuis(settings.derniereRevue) ?? 0 })
            : t('review.jamais')
        }}
      </span>
      <span class="ml-auto text-xs text-lien">→</span>
    </button>

    <slot />

    <div class="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <!--
        « Actionnables » vient en premier, délibérément : c'est la seule tuile
        qui répond à une question — que puis-je faire maintenant — là où les
        autres comptent.
      -->
      <Tuile
        :label="t('dashboard.actionableActions')"
        :value="kpi.actionableActions"
      />
      <Tuile :label="t('dashboard.projetsActifs')" :value="kpi.projetsActifs" />
      <Tuile :label="t('dashboard.actionsOuvertes')" :value="kpi.actionsOuvertes" />
      <Tuile
        :label="t('dashboard.ageMoyen')"
        :value="kpi.meanAgeOfOpenActions"
        :unite="t('dashboard.j')"
      />
      <Tuile :label="t('dashboard.decisions')" :value="kpi.decisions" />
      <Tuile
        :label="t('dashboard.sansEcheance')"
        :value="kpi.actionsWithoutDue"
        :warning="kpi.actionsWithoutDue > 0"
      />
      <Tuile
        :label="t('dashboard.enRetard')"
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
        {{ t('dashboard.avancementDesProjectsActifs') }}
      </h2>
      <p v-if="!progress.length" class="px-4 py-3 text-sm text-doux">
        {{ t('dashboard.aucunProjectActif') }}
      </p>
      <ul v-else class="divide-y divide-douce">
        <li v-for="a in progress" :key="a.project.id" class="px-4 py-3">
          <div class="flex items-baseline justify-between gap-4">
            <button
              class="text-left text-sm hover:underline"
              @click="emit('choose', a.project.id)"
            >
              {{ a.project.title }}
            </button>
            <span class="text-xs tabular-nums text-doux">
              {{ a.ratio === null ? 'aucune action' : `${a.done}/${a.total}` }}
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
      Qui bloque quoi. Groupé par personne et non par action : la question
      qu'on se pose devant cette liste est « qui dois-je relancer », pas
      « qu'est-ce qui traîne ».
    -->
    <section v-if="attentes.length" class="mb-6">
      <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-doux">
        {{ t('dashboard.enAttenteDe') }}
      </h2>
      <ul class="divide-y divide-douce rounded-lg border border-bordure">
        <li v-for="g in attentes" :key="g.qui || '__sans__'" class="px-4 py-2">
          <p class="mb-1 flex items-baseline gap-2 text-sm">
            <span :class="g.qui ? 'font-medium' : 'text-doux'">
              {{ g.qui || t('dashboard.sansDestinataire') }}
            </span>
            <span class="text-xs tabular-nums text-faible">{{ g.actions.length }}</span>
          </p>
          <button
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
        :empty="t('dashboard.toutEstDate')"
        @choose="emit('choose', $event)"
      />
      <Liste
        :title="t('dashboard.overdueActions')"
        :entities="overdueActions(entities)"
        :empty="t('dashboard.rienEnRetard')"
        @choose="emit('choose', $event)"
      />
      <Liste
        :title="t('dashboard.dormantProjects')"
        :entities="dormants"
        :empty="t('dashboard.aucunProjetEnSommeil')"
        @choose="emit('choose', $event)"
      />
      <Liste
        :title="t('dashboard.orphanNotes')"
        :entities="orphanNotes(entities)"
        :empty="t('dashboard.toutesLesNotesSontRattachees')"
        @choose="emit('choose', $event)"
      />
    </div>
  </div>
</template>
