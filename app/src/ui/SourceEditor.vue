<script setup lang="ts">
import { markdown } from '@codemirror/lang-markdown'
import { EditorState } from '@codemirror/state'
import { minimalSetup, EditorView } from 'codemirror'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { raccourcisVscode } from './shortcuts'
import { useReglages } from './settings-context'

const props = defineProps<{ content: string; noteId: string }>()
const emit = defineEmits<{ update: [content: string] }>()

const settings = useReglages()
const hote = ref<HTMLElement>()
let view: EditorView | undefined

/*
 * Deliberately transparent theme: CodeMirror inherits the body's colours, so
 * dark mode follows `prefers-color-scheme` with no JavaScript toggle.
 */
const theme = EditorView.theme({
  // Même réglage que l'aperçu : les trois modes rendent le même texte.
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
      ...(settings.value.raccourcisVscode ? [raccourcisVscode()] : []),
      EditorView.lineWrapping,
      EditorView.updateListener.of((v) => {
        if (v.docChanged) emit('update', v.state.doc.toString())
      }),
    ],
  })

onMounted(() => {
  view = new EditorView({ state: create(props.content), parent: hote.value! })
})

// Resync only when the note changes: otherwise every save would rewrite the
// document out from under the user's caret.
watch(
  () => props.noteId,
  () => view?.setState(create(props.content)),
)

onBeforeUnmount(() => view?.destroy())
</script>

<template>
  <div ref="hote" class="min-h-[50vh]" />
</template>
