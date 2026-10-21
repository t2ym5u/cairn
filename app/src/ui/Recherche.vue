<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { inventaireTags } from '../domain/champs'
import { TYPES, type Entity, type EntityType } from '../domain/types'
import { decouperExtrait } from '../domain/recherche'
import type { Critere, IndexPort, Resultat } from '../ports'

const props = defineProps<{ index: IndexPort; entites: Entity[]; context?: string }>()
const emit = defineEmits<{ choisir: [id: string] }>()

const texte = ref('')
const types = ref<EntityType[]>([])
const tags = ref<string[]>([])
const project = ref('')
const depuis = ref('')
const jusqu = ref('')
const resultats = ref<Resultat[]>([])
const erreur = ref<string>()
const cherche = ref(false)

const tousTags = computed(() => inventaireTags(props.entites))
const projects = computed(() =>
  props.entites
    .filter((e) => e.type === 'projet')
    .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
)

const critere = computed<Critere>(() => ({
  texte: texte.value.trim() || undefined,
  types: types.value.length ? types.value : undefined,
  tags: tags.value.length ? tags.value : undefined,
  project: project.value || undefined,
  // `__sans` ne se traduit pas en SQL : le filtrage se fait déjà en amont.
  context: props.context && props.context !== '__sans' ? props.context : undefined,
  depuis: depuis.value ? { champ: 'modifie', valeur: depuis.value } : undefined,
  jusqu: jusqu.value ? { champ: 'modifie', valeur: jusqu.value } : undefined,
  limite: 200,
}))

const actif = computed(() => {
  const c = critere.value
  return !!(c.texte || c.types || c.tags || c.project || c.depuis || c.jusqu)
})

let jeton = 0
watch(
  critere,
  async (c) => {
    if (!actif.value) {
      resultats.value = []
      erreur.value = undefined
      return
    }
    const mien = ++jeton
    cherche.value = true
    try {
      const r = await props.index.chercher(c)
      // Une requête plus ancienne ne doit pas écraser une plus récente.
      if (mien === jeton) {
        resultats.value = r
        erreur.value = undefined
      }
    } catch (e) {
      if (mien === jeton) {
        resultats.value = []
        erreur.value = e instanceof Error ? e.message : String(e)
      }
    } finally {
      if (mien === jeton) cherche.value = false
    }
  },
  { deep: true },
)

/** Rend la liste avec `v` ajouté ou retiré. Le modèle est réassigné par l'appelant. */
const basculer = <T,>(courant: T[], v: T): T[] =>
  courant.includes(v) ? courant.filter((x) => x !== v) : [...courant, v]

function reinitialiser() {
  texte.value = ''
  types.value = []
  tags.value = []
  project.value = ''
  depuis.value = ''
  jusqu.value = ''
}

const champ =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <div class="mx-auto max-w-3xl px-8 py-6">
    <h1 class="mb-4 text-xl font-semibold">Recherche</h1>

    <input
      v-model="texte"
      type="search"
      placeholder="Chercher dans toutes les notes…"
      class="w-full rounded-lg border border-forte bg-transparent px-3 py-2 outline-none placeholder:text-faible focus:border-focus"
    />
    <p class="mt-1 text-xs text-doux">
      Plusieurs mots : tous requis. <code>"entre guillemets"</code> : expression
      exacte. <code>-mot</code> : exclure. Titre, contenu et tags sont indexés.
    </p>

    <section class="mt-4 rounded-lg border border-bordure p-3">
      <div class="mb-2 flex flex-wrap items-center gap-1">
        <span class="mr-1 text-xs text-doux">Type</span>
        <button
          v-for="t in TYPES"
          :key="t"
          class="rounded px-2 py-0.5 text-xs"
          :class="types.includes(t) ? 'bg-inverse text-sur-inverse' : 'bg-survol hover:bg-actif'"
          @click="types = basculer(types, t)"
        >{{ t }}</button>
      </div>

      <div v-if="tousTags.length" class="mb-2 flex flex-wrap items-center gap-1">
        <span class="mr-1 text-xs text-doux">Tag</span>
        <button
          v-for="t in tousTags.slice(0, 20)"
          :key="t.tag"
          class="rounded px-2 py-0.5 text-xs"
          :class="tags.includes(t.tag) ? 'bg-inverse text-sur-inverse' : 'bg-survol hover:bg-actif'"
          @click="tags = basculer(tags, t.tag)"
        >{{ t.tag }} <span class="text-faible">{{ t.nombre }}</span></button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <select v-model="project" :class="champ">
          <option value="">Tous les projets</option>
          <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.title }}</option>
        </select>
        <span class="text-xs text-doux">modifié entre</span>
        <input v-model="depuis" type="date" :class="champ" />
        <span class="text-xs text-doux">et</span>
        <input v-model="jusqu" type="date" :class="champ" />
        <button
          v-if="actif"
          class="ml-auto text-xs text-doux underline-offset-2 hover:underline"
          @click="reinitialiser"
        >Tout effacer</button>
      </div>
    </section>

    <p v-if="erreur" class="mt-4 rounded-md bg-alerte-fond p-3 text-sm text-alerte">
      {{ erreur }}
    </p>

    <p v-else-if="!actif" class="mt-6 text-sm text-doux">
      Saisis un terme ou choisis un filtre.
    </p>

    <template v-else>
      <p class="mt-4 text-xs text-doux">
        {{
          cherche
            ? 'Recherche…'
            : `${resultats.length} résultat${resultats.length > 1 ? 's' : ''}`
        }}
      </p>

      <ul class="mt-2 divide-y divide-douce rounded-lg border border-bordure">
        <li v-if="!resultats.length && !cherche" class="px-4 py-3 text-sm text-doux">
          Aucune note ne correspond.
        </li>
        <li v-for="r in resultats" :key="r.entite.id">
          <button
            class="block w-full px-4 py-2.5 text-left hover:bg-survol"
            @click="emit('choisir', r.entite.id)"
          >
            <span class="flex items-baseline gap-2">
              <span class="min-w-0 flex-1 truncate text-sm font-medium">{{ r.entite.title }}</span>
              <span class="shrink-0 text-xs text-faible">{{ r.entite.type }}</span>
            </span>
            <span class="mt-0.5 block font-mono text-xs text-faible">{{ r.entite.id }}</span>
            <span v-if="r.extrait" class="mt-1 block text-xs leading-relaxed text-doux">
              <template v-for="(m, i) in decouperExtrait(r.extrait)" :key="i"
                ><mark v-if="m.trouve" class="rounded bg-lien-fond px-0.5 text-lien">{{
                  m.texte
                }}</mark
                ><span v-else>{{ m.texte }}</span></template
              >
            </span>
            <span v-if="r.entite.tags.length" class="mt-1 flex flex-wrap gap-1">
              <span
                v-for="t in r.entite.tags"
                :key="t"
                class="rounded bg-survol px-1.5 py-0.5 text-xs text-doux"
              >{{ t }}</span>
            </span>
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>
