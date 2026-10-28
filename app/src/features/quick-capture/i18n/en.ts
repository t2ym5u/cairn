/**
 * Messages for « quick-capture », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'quickCapture.capture': 'Capture',
  'quickCapture.filed': 'Filed under {folder}/ and tagged “capture”',
  'quickCapture.placeholder':
    'Jot something down… (Enter to capture, Shift+Enter for a new line)',
  'quickCapture.label': 'Quick capture',
  'quickCapture.description':
    'A second window summoned by a global shortcut, to jot something down without leaving what you are doing.',
}

export default en
