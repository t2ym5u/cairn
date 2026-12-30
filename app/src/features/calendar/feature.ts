import type { Feature } from '../api'
import CalendarsSettings from './ui/CalendarsSettings.vue'
import fr from './i18n/fr'
import en from './i18n/en'

export const calendar: Feature = {
  id: 'calendar',
  label: 'calendar.label',
  description: 'calendar.description',
  permissions: ['http:default'],
  settings: [
    { kind: 'note', text: 'settings.calendarUrlHint' },
    {
      kind: 'custom',
      component: CalendarsSettings,
      props: (c) => ({ settings: c.settings }),
    },
    {
      kind: 'choice',
      key: 'calendrierMinutes',
      label: 'settings.refreshAutomatically',
      hint: 'settings.refreshOnFocus',
      // An ICS subscription is republished every few minutes at best.
      options: [
        { value: 0, label: 'settings.never' },
        { value: 5, label: 'settings.every5min' },
        { value: 15, label: 'settings.everyQuarterHour' },
        { value: 60, label: 'settings.everyHour' },
        { value: 480, label: 'settings.twiceADay' },
      ],
    },
  ],
  // Contributed to the agenda view, which merges feeds with the vault's own
  // deadlines: a note section would be the wrong place entirely.
  messages: { fr, en },
}
