<script setup lang="ts">
import { computed } from 'vue'
import {
  actionsEnRetard,
  actionsSansEcheance,
  avancementParProjet,
  notesOrphelines,
  projetsDormants,
  tableau,
} from '../domain/kpi'
import type { Entity } from '../domain/types'
import Liste from './List.vue'
import { useReglages } from './settings-context'
import Tuile from './Tile.vue'

const props = defineProps<{ entities: Entity[] }>()
const emit = defineEmits<{ choose: [id: string] }>()

const settings = useReglages()
const kpi = computed(() => tableau(props.entities, Date.now(), settings.value.seuilDormant))
const avancements = computed(() =>
  avancementParProjet(props.entities).filter((a) => a.project.status === 'actif'),
)
const dormants = computed(() =>
  projetsDormants(props.entities, settings.value.seuilDormant).map((d) => d.project),
)
</script>

<template>
  <div class="mx-auto max-w-4xl px-8 py-8">
    <h1 class="mb-5 text-xl font-semibold">Tableau de bord</h1>

    <slot />

    <div class="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tuile label="Projets actifs" :value="kpi.projetsActifs" />
      <Tuile label="Actions ouvertes" :value="kpi.actionsOuvertes" />
      <Tuile label="Âge moyen" :value="kpi.ageMoyenActionsOuvertes" unite="j" />
      <Tuile label="Décisions" :value="kpi.decisions" />
      <Tuile
        label="Sans échéance" :value="kpi.actionsSansEcheance"
        :warning="kpi.actionsSansEcheance > 0"
      />
      <Tuile label="En retard" :value="kpi.actionsEnRetard" :warning="kpi.actionsEnRetard > 0" />
      <Tuile
        label="Projets dormants" :value="kpi.projetsDormants"
        :warning="kpi.projetsDormants > 0"
      />
      <Tuile
        label="Notes orphelines" :value="kpi.notesOrphelines"
        :warning="kpi.notesOrphelines > 0"
      />
    </div>

    <section
      class="mb-6 rounded-lg border border-bordure bg-surface"
    >
      <h2 class="border-b border-bordure px-4 py-2 text-sm font-semibold">
        Avancement des projects actifs
      </h2>
      <p v-if="!avancements.length" class="px-4 py-3 text-sm text-doux">Aucun project actif.</p>
      <ul v-else class="divide-y divide-douce">
        <li v-for="a in avancements" :key="a.project.id" class="px-4 py-3">
          <div class="flex items-baseline justify-between gap-4">
            <button
              class="text-left text-sm hover:underline"
              @click="emit('choose', a.project.id)"
            >{{ a.project.title }}</button>
            <span class="text-xs tabular-nums text-doux">
              {{ a.ratio === null ? 'aucune action' : `${a.terminees}/${a.total}` }}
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

    <div class="grid gap-4 sm:grid-cols-2">
      <Liste
        title="Actions sans échéance" :entities="actionsSansEcheance(entities)"
        empty="Tout est daté." @choose="emit('choose', $event)"
      />
      <Liste
        title="Actions en retard" :entities="actionsEnRetard(entities)"
        empty="Rien en retard." @choose="emit('choose', $event)"
      />
      <Liste
        title="Projets dormants" :entities="dormants"
        empty="Aucun projet en sommeil." @choose="emit('choose', $event)"
      />
      <Liste
        title="Notes orphelines" :entities="notesOrphelines(entities)"
        empty="Toutes les notes sont rattachées." @choose="emit('choose', $event)"
      />
    </div>
  </div>
</template>
