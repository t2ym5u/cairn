import type { Feature } from '../api'
import Embeddings from './ui/Embeddings.vue'
import en from './i18n/en'
import fr from './i18n/fr'

export const semantic: Feature = {
  id: 'semantic',
  label: 'semantic.label',
  description: 'semantic.description',
  reglage: 'rechercheSemantique',
  permissions: ['http:default'],
  settings: [
    {
      kind: 'text',
      key: 'modeleEmbedding',
      label: 'semantic.model',
      wide: true,
      when: (r) => r.rechercheSemantique,
    },
    {
      kind: 'custom',
      component: Embeddings,
      props: (c) => ({ entities: c.entities, index: c.index, embedder: c.embedder }),
      when: (r) => r.rechercheSemantique,
    },
  ],
  messages: { fr, en },
}
