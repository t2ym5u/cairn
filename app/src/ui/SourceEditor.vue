<script setup lang="ts">
import { markdown } from '@codemirror/lang-markdown'
import { EditorState } from '@codemirror/state'
import { minimalSetup, EditorView } from 'codemirror'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { vscodeShortcuts } from './shortcuts'
import { useSettings } from './settings-context'

const props = defineProps<{
  content: string
  noteId: string
  /** Where a diagnostic asks to be taken. A new object means « again ». */
  goTo?: { line: number | null } | null
}>()
const emit = defineEmits<{ update: [content: string] }>()

const settings = useSettings()
const host = ref<HTMLElement>()
let view: EditorView | undefined

/*
 * Deliberately transparent theme: CodeMirror inherits the body's colours, so
 * dark mode follows `prefers-color-scheme` with no JavaScript toggle.
 */
const theme = EditorView.theme({
  // Same setting as the preview: the three modes render the same text.
  '&': {
    backgroundColor: 'transparent',
    color: 'inherit',
    fontSize: 'var(--taille-note, 0.875rem)',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-content': {
    fontFamily: 'var(--police-code)',
    padding: '0',
    caretColor: 'currentColor',
  },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'currentColor' },
  '.cm-gutters': { display: 'none' },
  '.cm-activeLine': { backgroundColor: 'transparent' },
})

const create = (content: string) =>
  EditorState.create({
    doc: content,
    extensions: [
      minimalSetup,
      markdown(),
      theme,
      // Placed ahead of `minimalSetup` in priority order: the VS Code bindings
      // must win over the default keymap.
      ...(settings.value.vscodeShortcuts ? [vscodeShortcuts()] : []),
      EditorView.lineWrapping,
      EditorView.updateListener.of((v) => {
        if (v.docChanged) emit('update', v.state.doc.toString())
      }),
    ],
  })

onMounted(() => {
  view = new EditorView({ state: create(props.content), parent: host.value! })
  jump(props.goTo)
})

/**
 * Taking the caret to a diagnostic's line.
 *
 * Here — and only here — the line number is a real coordinate. Driven by a
 * prop for the same reason as in the block editor: this one is loaded lazily
 * too, and an order can arrive before the view exists.
 */
function jump(order?: { line: number | null } | null) {
  if (!order || order.line === null || !view) return
  const n = Math.min(Math.max(order.line + 1, 1), view.state.doc.lines)
  const { from, to } = view.state.doc.line(n)
  view.dispatch({ selection: { anchor: from, head: to }, scrollIntoView: true })
  view.focus()
}

watch(() => props.goTo, jump)

// Resync only when the note changes: otherwise every save would rewrite the
// document out from under the user's caret.
watch(
  () => props.noteId,
  () => view?.setState(create(props.content)),
)

onBeforeUnmount(() => view?.destroy())
</script>

<template>
  <div ref="host" class="min-h-[50vh]" />
</template>
