import type { Feature } from '../api'
import { type HubBlock, parseBlock } from './domain/hub'
import { toPaper } from './domain/paper'
import fr from './i18n/fr'
import en from './i18n/en'
import HubBlockView from './ui/HubBlock.vue'

export const hub: Feature = {
  id: 'hub',
  label: 'hub.label',
  description: 'hub.description',
  reglage: 'blocsHub',
  fence: {
    claims: (info) => info === 'hub',
    parse: (_info, source) => parseBlock(source),
    component: HubBlockView,
    props: (c) => ({
      block: c.data as HubBlock,
      index: c.index,
      onChoose: c.events.onChoose,
    }),
    toPaper,
  },
  messages: { fr, en },
}
