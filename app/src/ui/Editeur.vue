<script setup lang="ts">
import { markdown } from '@codemirror/lang-markdown'
import { EditorState } from '@codemirror/state'
import { minimalSetup, EditorView } from 'codemirror'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { raccourcisVscode } from './raccourcis'
import { useReglages } from './reglages-contexte'

const props = defineProps<{ content: string; cle: string }>()
const emit = defineEmits<{ maj: [content: string] }>()

const reglages = useReglages()
const hote = ref<HTMLElement>()
let vue: EditorView | undefined

/*
 * Thème volontairement transparent : CodeMirror hérite des couleurs du corps,
 * donc le mode sombre suit `prefers-color-scheme` sans bascule en JavaScript.
 */
const theme = EditorView.theme({
  '&': { backgroundColor: 'transparent', color: 'inherit', fontSize: '13px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-content': { fontFamily: 'var(--police-code)', padding: '0', caretColor: 'currentColor' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'currentColor' },
  '.cm-gutters': { display: 'none' },
  '.cm-activeLine': { backgroundColor: 'transparent' },
})

const creer = (content: string) =>
  EditorState.create({
    doc: content,
    extensions: [
      minimalSetup,
      markdown(),
      theme,
      // Placé avant `minimalSetup` dans l'ordre de priorité : les liaisons
      // VS Code doivent l'emporter sur le clavier par défaut.
      ...(reglages.value.raccourcisVscode ? [raccourcisVscode()] : []),
      EditorView.lineWrapping,
      EditorView.updateListener.of((v) => {
        if (v.docChanged) emit('maj', v.state.doc.toString())
      }),
    ],
  })

onMounted(() => {
  vue = new EditorView({ state: creer(props.content), parent: hote.value! })
})

// Ne resynchroniser que sur changement de note : sinon chaque enregistrement
// réécrirait le document sous le curseur de l'utilisateur.
watch(
  () => props.cle,
  () => vue?.setState(creer(props.content)),
)

onBeforeUnmount(() => vue?.destroy())
</script>

<template>
  <div ref="hote" class="min-h-[50vh]" />
</template>
