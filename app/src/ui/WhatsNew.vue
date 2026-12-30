<script setup lang="ts">
/**
 * « What's new »: the release log, shown once after an update and on demand
 * from the settings.
 *
 * It reads `CHANGELOG.md`, bundled at build time (`releases.ts`) — the file on
 * the repository and the window in the application are one text, so neither
 * can say something the other does not.
 */
import { computed, onMounted, ref } from 'vue'
import { newSince } from '../domain/changelog'
import { render } from '../domain/render'
import { useT } from './i18n-context'
import { RELEASES as all, VERSION as version } from './releases'

const t = useT()

const props = defineProps<{
  /**
   * The last version this window was closed on. Empty shows every release
   * up to the running one — opened from the settings, or never seen yet.
   */
  since: string
}>()
const emit = defineEmits<{ close: [] }>()

/**
 * The unreleased section is shown on a development build only: there it is
 * what one is testing, and in a release it would announce work that did not
 * ship with it.
 */
const shown = computed(() => [
  ...(import.meta.env.DEV ? all.filter((r) => r.version === null && r.body) : []),
  ...newSince(all, props.since, version),
])

const sections = computed(() => shown.value.map((r) => ({ ...r, html: render(r.body) })))

const closer = ref<HTMLButtonElement>()
onMounted(() => closer.value?.focus())
</script>

<template>
  <!-- biome-ignore lint/a11y/noStaticElementInteractions: Escape for the whole
    window, whose focus sits on the close button below. -->
  <div
    class="fixed inset-0 z-50 flex items-start justify-center"
    @keydown.esc.prevent="emit('close')"
  >
    <!-- biome-ignore lint/a11y/noStaticElementInteractions: clicking beside
      closes, the mouse shortcut for Escape. -->
    <!-- biome-ignore lint/a11y/useKeyWithClickEvents: Escape is the keyboard equivalent -->
    <div class="absolute inset-0 bg-black/30" @click="emit('close')" />

    <div
      role="dialog"
      aria-modal="true"
      :aria-label="t('whatsNew.title')"
      class="relative mt-[10vh] flex max-h-[76vh] w-[min(44rem,92vw)] flex-col overflow-hidden rounded-xl border border-bordure bg-surface shadow-2xl"
    >
      <header
        class="flex shrink-0 items-baseline gap-3 border-b border-bordure px-5 py-3"
      >
        <h2 class="text-base font-semibold">{{ t('whatsNew.title') }}</h2>
        <span class="text-xs text-faible">{{ t('whatsNew.running', { version }) }}</span>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <p v-if="!sections.length" class="py-6 text-center text-sm text-doux">
          {{ t('whatsNew.nothing') }}
        </p>

        <section v-for="s in sections" :key="s.version ?? 'next'" class="mb-6 last:mb-0">
          <h3 class="mb-2 flex items-baseline gap-2">
            <span class="text-base font-semibold">
              {{ s.version ?? t('whatsNew.unreleased') }}
            </span>
            <span v-if="s.date" class="text-xs text-faible">{{ s.date }}</span>
          </h3>
          <!-- v-html : CHANGELOG.md, bundled with the application — our text,
            rendered with raw HTML off like every note. -->
          <!-- The log's own « ### Ajouté » sit under the version, not above it. -->
          <div
            class="prose-note [&_h3]:mt-4! [&_h3]:mb-1! [&_h3]:text-xs! [&_h3]:tracking-wide [&_h3]:text-doux! [&_h3]:uppercase"
            v-html="s.html"
          />
        </section>
      </div>

      <footer class="flex shrink-0 justify-end border-t border-bordure px-5 py-2.5">
        <button
          ref="closer"
          type="button"
          class="rounded-md border border-forte px-3 py-1 text-sm hover:bg-survol"
          @click="emit('close')"
        >
          {{ t('whatsNew.close') }}
        </button>
      </footer>
    </div>
  </div>
</template>
