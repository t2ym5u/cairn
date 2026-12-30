import type { Feature } from '../api'
import { claimsCell, type Cell, parseCell } from './domain/cell'
import fr from './i18n/fr'
import en from './i18n/en'
import CodeCell from './ui/CodeCell.vue'
import VariablesSettings from './ui/VariablesSettings.vue'

export const cells: Feature = {
  id: 'cells',
  label: 'cells.label',
  description: 'cells.description',
  reglage: 'cells',
  permissions: ['shell:allow-execute'],
  settings: [
    {
      kind: 'custom',
      component: VariablesSettings,
      props: (c) => ({ settings: c.settings }),
    },
  ],
  fence: {
    claims: claimsCell,
    parse: parseCell,
    component: CodeCell,
    props: (c) => ({
      cell: c.data as Cell,
      runner: c.runner,
      index: c.index,
      vaultVariables: c.variables.vault,
      noteVariables: c.variables.note,
      runVariables: c.variables.run,
      onVariables: c.events.onVariables,
      onOutput: c.events.onOutput,
    }),
  },
  messages: { fr, en },
}
