<script setup lang="ts">
import { ref, watch } from 'vue'
import { estAgrege, type BlocHub } from '../domain/hub'
import type { Entity } from '../domain/types'
import type { Groupe, IndexPort } from '../ports'

const props = defineProps<{ bloc: BlocHub; index: IndexPort }>()
const emit = defineEmits<{ choisir: [id: string] }>()

const entites = ref<Entity[]>([])
const groupes = ref<Groupe[]>([])
const erreur = ref<string>()
const chargement = ref(true)

watch(
  () => props.bloc,
  async (bloc) => {
    chargement.value = true
    erreur.value = undefined
    try {
      if (estAgrege(bloc.critere)) {
        groupes.value = await props.index.agreger(bloc.critere)
        entites.value = []
      } else {
        entites.value = (await props.index.chercher(bloc.critere)).map((r) => r.entite)
        groupes.value = []
      }
    } catch (e) {
      erreur.value = e instanceof Error ? e.message : String(e)
    } finally {
      chargement.value = false
    }
  },
  { immediate: true, deep: true },
)

const cellule = (e: Entity, champ: string): string => {
  const v = (e as unknown as Record<string, unknown>)[champ]
  return v === undefined || v === null || v === '' ? '—' : String(v)
}

/** Échelle rapportée au maximum : les barres comparent, elles ne mesurent pas. */
const part = (v: number): number => {
  const max = Math.max(...groupes.value.map((g) => g.valeur), 0)
  return max > 0 ? v / max : 0
}
</script>

<template>
  <figure
    class="my-4 rounded-lg border border-bordure bg-surface"
  >
    <figcaption
      v-if="bloc.title"
      class="border-b border-bordure px-4 py-2 text-sm font-semibold"
    >{{ bloc.title }}</figcaption>

    <p v-if="chargement" class="px-4 py-3 text-sm text-doux">…</p>

    <p
      v-else-if="erreur"
      class="px-4 py-3 text-sm text-alerte"
    >{{ erreur }}</p>

    <!-- compteur : un seul nombre, pas de graphique -->
    <p
      v-else-if="bloc.vue === 'compteur'"
      class="px-4 py-4 text-3xl font-semibold tabular-nums"
    >{{ estAgrege(bloc.critere) ? groupes.reduce((s, g) => s + g.valeur, 0) : entites.length }}</p>

    <!-- barres : une seule série, donc pas de légende — le title la nomme -->
    <div v-else-if="bloc.vue === 'barres'" class="space-y-[2px] p-4">
      <p v-if="!groupes.length" class="text-sm text-doux">Aucun résultat.</p>
      <div
        v-for="g in groupes"
        :key="String(g.cle)"
        class="grid grid-cols-[8rem_1fr_3rem] items-center gap-2 rounded px-1 py-0.5 hover:bg-survol"
        :title="`${g.cle ?? 'non renseigné'} : ${g.valeur}`"
      >
        <span class="truncate text-xs text-doux">
          {{ g.cle ?? 'non renseigné' }}
        </span>
        <span class="h-2 rounded-sm" :style="{ background: 'var(--viz-piste)' }">
          <span
            class="block h-full rounded-r-[4px]"
            :style="{ width: `${part(g.valeur) * 100}%`, background: 'var(--viz-serie-1)' }"
          />
        </span>
        <span class="text-right text-xs tabular-nums text-doux">{{ g.valeur }}</span>
      </div>
    </div>

    <!-- liste -->
    <ul
      v-else-if="bloc.vue === 'liste'"
      class="divide-y divide-douce"
    >
      <li v-if="!entites.length" class="px-4 py-3 text-sm text-doux">Aucun résultat.</li>
      <li v-for="e in entites" :key="e.id">
        <button
          class="block w-full px-4 py-1.5 text-left text-sm hover:bg-survol"
          @click="emit('choisir', e.id)"
        >{{ e.title }}</button>
      </li>
    </ul>

    <!-- table -->
    <div v-else class="overflow-x-auto">
      <p v-if="!entites.length" class="px-4 py-3 text-sm text-doux">Aucun résultat.</p>
      <table v-else class="w-full text-left text-sm">
        <thead>
          <tr class="border-b border-bordure">
            <th
              v-for="c in bloc.colonnes"
              :key="c"
              class="px-4 py-1.5 text-xs font-medium text-doux"
            >{{ c }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="e in entites"
            :key="e.id"
            class="cursor-pointer border-b border-douce last:border-0 hover:bg-survol"
            @click="emit('choisir', e.id)"
          >
            <td v-for="c in bloc.colonnes" :key="c" class="px-4 py-1.5">{{ cellule(e, c) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </figure>
</template>
