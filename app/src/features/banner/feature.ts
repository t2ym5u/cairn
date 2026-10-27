import type { Feature } from '../types'
import en from './i18n/en'
import fr from './i18n/fr'
import Banner from './ui/Banner.vue'

export const banner: Feature = {
  id: 'banner',
  label: 'banner.label',
  description: 'banner.description',
  reglage: 'bandeauNote',
  messages: { fr, en },
  note: {
    component: Banner,
    // Every note, every mode: what a note is waiting on does not stop being
    // true because it is being edited.
    visible: () => true,
    props: (c) => ({ entity: c.entity, entities: c.entities }),
  },
}
