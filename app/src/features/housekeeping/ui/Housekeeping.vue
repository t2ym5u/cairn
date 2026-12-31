<script setup lang="ts">
/**
 * Vault housekeeping: what could be put away, and what nothing points at.
 *
 * Proposals, never actions taken on their own. Archiving moves files and
 * deleting removes them — the two operations in this product that would be
 * worst to get wrong silently.
 */
import { computed, ref } from 'vue'
import type { Entity } from '../../api'
import { useT } from '../../ui-api'
import { archivable, leftBehind } from '../domain/archive'
import { deadLinkReport } from '../domain/dead-links'

const props = defineProps<{
  entities: Entity[]
  /** Attachments with no note pointing at them. Empty while not computed. */
  orphans: string[]
  seuil: number
}>()
const emit = defineEmits<{
  archive: [ids: string[]]
  deleteFiles: [paths: string[]]
  choose: [id: string]
}>()

const t = useT()

const candidates = computed(() => archivable(props.entities, props.seuil))
const keptIds = ref(new Set<string>())

const keptOrphans = ref(new Set<string>())

/** Live work attached to what is about to be put away. */
const enPlan = computed(() => leftBehind(props.entities, [...keptIds.value]))

/** Returns a new set; the caller reassigns. The template dereferences. */
function toggle(current: Set<string>, id: string): Set<string> {
  const s = new Set(current)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  return s
}

/** Computed from the notes in memory: no file is read again for it. */
const deadLinks = computed(() => deadLinkReport(props.entities))

const keepAll = () => (keptIds.value = new Set(candidates.value.map((e) => e.id)))
</script>

<template>
  <div class="mx-auto max-w-3xl px-8 py-6">
    <h1 class="mb-1 text-xl font-semibold">{{ t('housekeeping.title') }}</h1>
    <p class="mb-5 max-w-prose text-sm text-doux">{{ t('housekeeping.intro') }}</p>

    <!-- ------------------------------------------------------ archivage -->
    <section class="mb-6 rounded-lg border border-bordure p-4">
      <div class="mb-2 flex items-baseline gap-2">
        <h2 class="text-sm font-medium">{{ t('housekeeping.toArchive') }}</h2>
        <button
          type="button"
          v-if="candidates.length"
          class="ml-auto rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol"
          @click="keepAll"
        >
          {{ t('housekeeping.keepAll') }}
        </button>
      </div>
      <p class="mb-3 text-xs text-doux">
        {{ t('housekeeping.toArchiveHint', { dayCount: seuil }) }}
      </p>

      <p v-if="!candidates.length" class="text-sm text-doux">
        {{ t('housekeeping.nothingToArchive') }}
      </p>

      <ul v-else class="mb-3 space-y-0.5">
        <li v-for="e in candidates" :key="e.id">
          <label
            class="flex cursor-pointer items-baseline gap-2 rounded px-1 py-0.5 hover:bg-survol"
          >
            <input
              type="checkbox"
              class="shrink-0"
              :checked="keptIds.has(e.id)"
              @change="keptIds = toggle(keptIds, e.id)"
            >
            <span class="min-w-0 flex-1 truncate text-sm">{{ e.title }}</span>
            <span class="shrink-0 font-mono text-xs text-faible">
              {{ e.modified.slice(0, 10) }}
            </span>
          </label>
        </li>
      </ul>

      <!--
        The live work attached to what is leaving. Shown, never carried off in
        silence: that is how a system loses work.
      -->
      <div
        v-if="enPlan.length"
        class="mb-3 rounded-md border border-alerte-bordure bg-alerte-fond p-2"
      >
        <p class="mb-1 text-xs text-alerte">
          {{ t('housekeeping.leftBehind', { n: enPlan.length }) }}
        </p>
        <button
          type="button"
          v-for="a in enPlan"
          :key="a.id"
          class="block w-full truncate rounded px-1 text-left text-xs text-alerte hover:bg-survol"
          @click="emit('choose', a.id)"
        >
          {{ a.title }}
        </button>
      </div>

      <button
        type="button"
        v-if="candidates.length"
        class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
        :disabled="!keptIds.size"
        @click="emit('archive', [...keptIds])"
      >
        {{ t('housekeeping.archive', { n: keptIds.size }) }}
      </button>
    </section>

    <!-- ------------------------------------------------ orphan attachments -->
    <section class="rounded-lg border border-bordure p-4">
      <h2 class="mb-2 text-sm font-medium">{{ t('housekeeping.orphans') }}</h2>
      <p class="mb-3 text-xs text-doux">{{ t('housekeeping.orphansHelp') }}</p>

      <p v-if="!orphans.length" class="text-sm text-doux">
        {{ t('housekeeping.noOrphan') }}
      </p>

      <template v-else>
        <ul class="mb-3 space-y-0.5">
          <li v-for="f in orphans" :key="f">
            <label
              class="flex cursor-pointer items-baseline gap-2 rounded px-1 py-0.5 hover:bg-survol"
            >
              <input
                type="checkbox"
                class="shrink-0"
                :checked="keptOrphans.has(f)"
                @change="keptOrphans = toggle(keptOrphans, f)"
              >
              <span class="min-w-0 flex-1 truncate font-mono text-xs">{{ f }}</span>
            </label>
          </li>
        </ul>
        <button
          type="button"
          class="rounded-md bg-erreur-plein px-3 py-1.5 text-sm font-medium text-sur-plein hover:opacity-90 disabled:opacity-50"
          :disabled="!keptOrphans.size"
          @click="emit('deleteFiles', [...keptOrphans])"
        >
          {{ t('housekeeping.delete', { n: keptOrphans.size }) }}
        </button>
      </template>
    </section>

    <!-- ------------------------------------------------------ dead links -->
    <section class="mt-6 rounded-lg border border-bordure p-4">
      <h2 class="mb-2 text-sm font-medium">{{ t('housekeeping.deadLinks') }}</h2>
      <p class="mb-3 text-xs text-doux">{{ t('housekeeping.deadLinksHelp') }}</p>

      <p v-if="!deadLinks.total" class="text-sm text-doux">
        {{ t('housekeeping.noDeadLink') }}
      </p>

      <template v-else>
        <p class="mb-2 text-sm text-alerte">
          {{
            t('housekeeping.deadLinkCount', {
              n: deadLinks.total,
              cibles: deadLinks.targets.length,
            })
          }}
        </p>
        <ul class="space-y-2">
          <li v-for="d in deadLinks.targets" :key="d.target">
            <p class="flex items-baseline gap-2">
              <span class="min-w-0 truncate font-mono text-xs">[[{{ d.target }}]]</span>
              <span class="shrink-0 text-xs text-faible">
                {{ t('housekeeping.citedBy', { n: d.sources.length }) }}
              </span>
            </p>
            <div class="flex flex-wrap gap-1 pl-2">
              <button
                type="button"
                v-for="s in d.sources"
                :key="s.id"
                class="truncate rounded px-1 text-left text-xs text-lien hover:bg-survol"
                @click="emit('choose', s.id)"
              >
                {{ s.title }}
              </button>
            </div>
          </li>
        </ul>
      </template>
    </section>

    <!--
      Whatever else is vault-wide curation. The feature owns archiving and the
      orphaned attachments; the host fills this in with the tag and domain
      panels, which belong to the same page without belonging to this feature.
    -->
    <slot />
  </div>
</template>
