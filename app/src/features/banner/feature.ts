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
    // Toutes les notes, tous les modes : ce qu'une note attend ne cesse pas
    // d'être vrai parce qu'on l'édite.
    visible: () => true,
    props: (c) => ({ entity: c.entity, entities: c.entities }),
  },
}
