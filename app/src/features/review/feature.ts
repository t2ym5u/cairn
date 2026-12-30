import type { Feature } from '../api'
import en from './i18n/en'
import fr from './i18n/fr'

export const review: Feature = {
  id: 'review',
  label: 'review.label',
  description: 'review.description',
  settings: [
    {
      kind: 'number',
      key: 'projectLimit',
      label: 'review.limit.setting',
      hint: 'review.limit.settingHint',
      min: 1,
      max: 100,
    },
    {
      kind: 'choice',
      key: 'projectLimitMode',
      label: 'review.limit.mode',
      hint: 'review.limit.modeHint',
      options: [
        { value: 'block', label: 'review.limit.modeBlock' },
        { value: 'warn', label: 'review.limit.modeWarn' },
      ],
    },
    {
      kind: 'number',
      key: 'cadenceRevue',
      label: 'review.limit.cadence',
      min: 1,
      max: 90,
      unit: {
        key: 'cadenceRevueUnite',
        title: 'review.limit.unitHint',
        options: [
          { value: 'calendar', label: 'review.limit.days' },
          { value: 'working', label: 'review.limit.workingDays' },
        ],
      },
    },
  ],
  messages: { fr, en },
  // No toggle: the review is the product's bet, not an option. Its cadence is
  // adjustable; its existence is not.
}
