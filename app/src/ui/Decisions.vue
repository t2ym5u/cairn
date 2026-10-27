<script setup lang="ts">
import { etiquetteBcp47 } from '../domain/i18n'
import { computed, ref } from 'vue'
import { journalDecisions } from '../domain/agenda'
import type { Entity } from '../domain/types'
import { useT, useLocale } from './i18n-context'

const t = useT()
const locale = useLocale()

const props = defineProps<{ entities: Entity[] }>()
const emit = defineEmits<{ choose: [id: string] }>()

const project = ref('')

const projects = computed(() =>
  props.entities
    .filter((e) => e.type === 'projet')
    .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
)

const months = computed(() =>
  journalDecisions(props.entities, project.value || undefined),
)

const libelleMois = (key: string) =>
  new Date(`${key}-01T12:00:00`).toLocaleDateString(etiquetteBcp47(locale.value), {
    month: 'long',
    year: 'numeric',
  })

const titreProjet = (id?: string) =>
  id ? (props.entities.find((e) => e.id === id)?.title ?? id) : undefined
</script>

<template>
  <div class="mx-auto max-w-3xl px-8 py-6">
    <div class="mb-1 flex items-baseline justify-between gap-4">
      <h1 class="text-xl font-semibold">{{ t('decisions.decisions') }}</h1>
      <select
        v-model="project"
        class="rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus"
      >
        <option value="">{{ t('decisions.tousLesProjects') }}</option>
        <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.title }}</option>
      </select>
    </div>
    <p class="mb-5 text-sm text-doux">
      {{ t('decisions.ceQuiAEteTranche') }}
    </p>

    <p v-if="!months.length" class="text-sm text-doux">
      {{ t('decisions.aucuneDecisionEnregistree') }}
    </p>

    <section v-for="m in months" :key="m.key" class="mb-6">
      <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-doux">
        {{ libelleMois(m.key) }}
      </h2>

      <article
        v-for="d in m.decisions"
        :key="d.id"
        class="mb-2 rounded-lg border border-bordure p-4 last:mb-0"
      >
        <div class="flex items-baseline justify-between gap-3">
          <button
            class="min-w-0 flex-1 text-left text-sm font-medium hover:underline"
            @click="emit('choose', d.id)"
          >
            {{ d.title }}
          </button>
          <span class="shrink-0 text-xs tabular-nums text-faible">{{ d.date }}</span>
        </div>

        <p v-if="titreProjet(d.project)" class="mt-0.5 text-xs text-faible">
          {{ titreProjet(d.project) }}
        </p>

        <dl class="mt-2 space-y-1 text-sm">
          <div v-if="d.context" class="flex gap-2">
            <dt class="w-24 shrink-0 text-xs text-doux">{{ t('decisions.contexte') }}</dt>
            <dd class="min-w-0">{{ d.context }}</dd>
          </div>
          <div v-if="d.choice" class="flex gap-2">
            <dt class="w-24 shrink-0 text-xs text-doux">{{ t('decisions.choix') }}</dt>
            <dd class="min-w-0 font-medium">{{ d.choice }}</dd>
          </div>
          <div v-if="d.consequences" class="flex gap-2">
            <dt class="w-24 shrink-0 text-xs text-doux">
              {{ t('decisions.consequences') }}
            </dt>
            <dd class="min-w-0">{{ d.consequences }}</dd>
          </div>
        </dl>
      </article>
    </section>
  </div>
</template>
