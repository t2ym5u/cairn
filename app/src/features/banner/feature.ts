import type { Fonctionnalite } from '../types'
import en from './i18n/en'
import fr from './i18n/fr'
import Banner from './ui/Banner.vue'

export const banner: Fonctionnalite = {
  id: 'banner',
  label: 'banner.label',
  description: 'banner.description',
  reglage: 'bandeauNote',
  messages: { fr, en },
  note: {
    composant: Banner,
    // Toutes les notes, tous les modes : ce qu'une note attend ne cesse pas
    // d'être vrai parce qu'on l'édite.
    visible: () => true,
    props: (c) => ({ entity: c.entity, entities: c.entities }),
  },
}
