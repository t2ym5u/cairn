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
import Liste from './Liste.vue'
import { useReglages } from './reglages-contexte'
import Tuile from './Tuile.vue'

const props = defineProps<{ entites: Entity[] }>()
const emit = defineEmits<{ choisir: [id: string] }>()

const reglages = useReglages()
const kpi = computed(() => tableau(props.entites, Date.now(), reglages.value.seuilDormant))
const avancements = computed(() =>
  avancementParProjet(props.entites).filter((a) => a.project.status === 'actif'),
)
const dormants = computed(() =>
  projetsDormants(props.entites, reglages.value.seuilDormant).map((d) => d.project),
)
</script>

<template>
  <div class="mx-auto max-w-4xl px-8 py-8">
    <h1 class="mb-5 text-xl font-semibold">Tableau de bord</h1>

    <slot />

    <div class="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tuile libelle="Projets actifs" :valeur="kpi.projetsActifs" />
      <Tuile libelle="Actions ouvertes" :valeur="kpi.actionsOuvertes" />
      <Tuile libelle="Âge moyen" :valeur="kpi.ageMoyenActionsOuvertes" unite="j" />
      <Tuile libelle="Décisions" :valeur="kpi.decisions" />
      <Tuile
        libelle="Sans échéance" :valeur="kpi.actionsSansEcheance"
        :alerte="kpi.actionsSansEcheance > 0"
      />
      <Tuile libelle="En retard" :valeur="kpi.actionsEnRetard" :alerte="kpi.actionsEnRetard > 0" />
      <Tuile
        libelle="Projets dormants" :valeur="kpi.projetsDormants"
        :alerte="kpi.projetsDormants > 0"
      />
      <Tuile
        libelle="Notes orphelines" :valeur="kpi.notesOrphelines"
        :alerte="kpi.notesOrphelines > 0"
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
              @click="emit('choisir', a.project.id)"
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
        title="Actions sans échéance" :entites="actionsSansEcheance(entites)"
        vide="Tout est daté." @choisir="emit('choisir', $event)"
      />
      <Liste
        title="Actions en retard" :entites="actionsEnRetard(entites)"
        vide="Rien en retard." @choisir="emit('choisir', $event)"
      />
      <Liste
        title="Projets dormants" :entites="dormants"
        vide="Aucun projet en sommeil." @choisir="emit('choisir', $event)"
      />
      <Liste
        title="Notes orphelines" :entites="notesOrphelines(entites)"
        vide="Toutes les notes sont rattachées." @choisir="emit('choisir', $event)"
      />
    </div>
  </div>
</template>
