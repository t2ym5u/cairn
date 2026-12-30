/**
 * The running version and its release log, as bundled at build time.
 *
 * Apart from the window so that the application root can decide whether to
 * open it without rendering it.
 */
import changelog from '../../../CHANGELOG.md?raw'
import { parseChangelog } from '../domain/changelog'

export const VERSION = __APP_VERSION__

export const RELEASES = parseChangelog(changelog)
