import type { Feature } from '../api'
import fr from './i18n/fr'
import en from './i18n/en'
import MermaidBlock from './ui/MermaidBlock.vue'

export const diagrams: Feature = {
  id: 'diagrams',
  label: 'diagrams.label',
  description: 'diagrams.description',
  reglage: 'diagrammes',
  fence: {
    claims: (info) => info.toLowerCase() === 'mermaid',
    parse: (_info, source) => source,
    component: MermaidBlock,
    props: (c) => ({ source: c.source }),
  },
  messages: { fr, en },
}
