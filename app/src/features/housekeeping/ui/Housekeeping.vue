<script setup lang="ts">
/**
 * Vault housekeeping: what could be put away, and what nothing points at.
 *
 * Proposals, never actions taken on their own. Archiving moves files and
 * deleting removes them — the two operations in this product that would be
 * worst to get wrong silently.
 */
import { computed, ref } from 'vue'
import type { Entity } from '../../../domain/types'
import { useT } from '../../../ui/i18n-context'
import { archivables, laissesEnPlan } from '../domain/archive'

const props = defineProps<{
  entities: Entity[]
  /** Attachments with no note pointing at them. Empty while not computed. */
  orphelins: string[]
  seuil: number
}>()
const emit = defineEmits<{
  archiver: [ids: string[]]
  supprimerFichiers: [chemins: string[]]
  choose: [id: string]
}>()

const t = useT()

const candidats = computed(() => archivables(props.entities, props.seuil))
const retenus = ref(new Set<string>())

const orphelinsRetenus = ref(new Set<string>())

/** Live work attached to what is about to be put away. */
const enPlan = computed(() => laissesEnPlan(props.entities, [...retenus.value]))

/** Rend un nouvel ensemble ; l'appelant réaffecte. Le gabarit déréférence. */
function basculer(courant: Set<string>, id: string): Set<string> {
  const s = new Set(courant)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  return s
}

const toutRetenir = () => (retenus.value = new Set(candidats.value.map((e) => e.id)))
</script>

<template>
  <div class="mx-auto max-w-3xl px-8 py-6">
    <h1 class="mb-1 text-xl font-semibold">{{ t('housekeeping.titre') }}</h1>
    <p class="mb-5 max-w-prose text-sm text-doux">{{ t('housekeeping.intro') }}</p>

    <!-- ------------------------------------------------------ archivage -->
    <section class="mb-6 rounded-lg border border-bordure p-4">
      <div class="mb-2 flex items-baseline gap-2">
        <h2 class="text-sm font-medium">{{ t('housekeeping.aArchiver') }}</h2>
        <button
          v-if="candidats.length"
          class="ml-auto rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol"
          @click="toutRetenir"
        >
          {{ t('housekeeping.toutRetenir') }}
        </button>
      </div>
      <p class="mb-3 text-xs text-doux">
        {{ t('housekeeping.aArchiverAide', { jours: seuil }) }}
      </p>

      <p v-if="!candidats.length" class="text-sm text-doux">
        {{ t('housekeeping.rienAArchiver') }}
      </p>

      <ul v-else class="mb-3 space-y-0.5">
        <li v-for="e in candidats" :key="e.id">
          <label
            class="flex cursor-pointer items-baseline gap-2 rounded px-1 py-0.5 hover:bg-survol"
          >
            <input
              type="checkbox"
              class="shrink-0"
              :checked="retenus.has(e.id)"
              @change="retenus = basculer(retenus, e.id)"
            />
            <span class="min-w-0 flex-1 truncate text-sm">{{ e.title }}</span>
            <span class="shrink-0 font-mono text-xs text-faible">
              {{ e.modified.slice(0, 10) }}
            </span>
          </label>
        </li>
      </ul>

      <!--
        Le travail vivant rattaché à ce qui part. Montré, jamais emporté en
        silence : c'est ainsi qu'un système perd du travail.
      -->
      <div
        v-if="enPlan.length"
        class="mb-3 rounded-md border border-alerte-bordure bg-alerte-fond p-2"
      >
        <p class="mb-1 text-xs text-alerte">
          {{ t('housekeeping.laissesEnPlan', { n: enPlan.length }) }}
        </p>
        <button
          v-for="a in enPlan"
          :key="a.id"
          class="block w-full truncate rounded px-1 text-left text-xs text-alerte hover:bg-survol"
          @click="emit('choose', a.id)"
        >
          {{ a.title }}
        </button>
      </div>

      <button
        v-if="candidats.length"
        class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
        :disabled="!retenus.size"
        @click="emit('archiver', [...retenus])"
      >
        {{ t('housekeeping.archiver', { n: retenus.size }) }}
      </button>
    </section>

    <!-- ------------------------------------------- pièces jointes orphelines -->
    <section class="rounded-lg border border-bordure p-4">
      <h2 class="mb-2 text-sm font-medium">{{ t('housekeeping.orphelins') }}</h2>
      <p class="mb-3 text-xs text-doux">{{ t('housekeeping.orphelinsAide') }}</p>

      <p v-if="!orphelins.length" class="text-sm text-doux">
        {{ t('housekeeping.rienDOrphelin') }}
      </p>

      <template v-else>
        <ul class="mb-3 space-y-0.5">
          <li v-for="f in orphelins" :key="f">
            <label
              class="flex cursor-pointer items-baseline gap-2 rounded px-1 py-0.5 hover:bg-survol"
            >
              <input
                type="checkbox"
                class="shrink-0"
                :checked="orphelinsRetenus.has(f)"
                @change="orphelinsRetenus = basculer(orphelinsRetenus, f)"
              />
              <span class="min-w-0 flex-1 truncate font-mono text-xs">{{ f }}</span>
            </label>
          </li>
        </ul>
        <button
          class="rounded-md bg-erreur-plein px-3 py-1.5 text-sm font-medium text-sur-plein hover:opacity-90 disabled:opacity-50"
          :disabled="!orphelinsRetenus.size"
          @click="emit('supprimerFichiers', [...orphelinsRetenus])"
        >
          {{ t('housekeeping.supprimer', { n: orphelinsRetenus.size }) }}
        </button>
      </template>
    </section>
  </div>
</template>
