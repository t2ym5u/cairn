/**
 * The release log, read for the « What's new » window.
 *
 * The source is `CHANGELOG.md` at the root of the product, the file one reads
 * on the repository — not a second list kept for the application. Two lists
 * drift: the one nobody sees on the repository is the one that goes stale.
 *
 * The format is Keep a Changelog's, as that file announces it: one `## [x.y.z]
 * — YYYY-MM-DD` heading per release, newest first, and `## [Non publié]` on top
 * for what is merged but not yet released. What sits above the first release
 * heading is the file's preamble, for the repository reader only.
 */

export interface Release {
  /** `null` for the « unreleased » section. */
  version: string | null
  /** ISO day, or `null` when unreleased. */
  date: string | null
  /** The section's Markdown, heading excluded. */
  body: string
}

const HEADING = /^## \[([^\]]+)\](?:\s*[—–-]\s*(\d{4}-\d{2}-\d{2}))?\s*$/
const SEMVER = /^\d+\.\d+\.\d+$/

export const isVersion = (v: string): boolean => SEMVER.test(v)

/** Splits the file into its sections, in file order — newest first. */
export function parseChangelog(md: string): Release[] {
  const out: Release[] = []
  let current: { release: Release; lines: string[] } | null = null
  const close = () => {
    if (current) current.release.body = current.lines.join('\n').trim()
  }
  for (const line of md.split(/\r?\n/)) {
    const m = HEADING.exec(line)
    if (m) {
      close()
      const label = m[1].trim()
      current = {
        release: {
          version: isVersion(label) ? label : null,
          date: m[2] ?? null,
          body: '',
        },
        lines: [],
      }
      out.push(current.release)
    } else if (current) {
      // Link references at the foot (`[0.1.0]: https://…`) belong to no section.
      if (/^\[[^\]]+\]:\s/.test(line)) continue
      current.lines.push(line)
    }
  }
  close()
  return out
}

/** Negative, zero or positive, as `sort` wants. Not a version sorts first. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d
  }
  return 0
}

/**
 * The releases worth announcing to someone who last saw `lastSeen`.
 *
 * Newer than what they saw, and no newer than what they run: a log shipped
 * with 0.3.0 may already hold a 0.3.1 heading on a development build.
 * `lastSeen` empty means they never saw any — on a first launch, or on the
 * first launch of the first build that knows how to ask.
 */
export function newSince(
  releases: Release[],
  lastSeen: string,
  current: string,
): Release[] {
  return releases.filter(
    (r) =>
      r.version !== null &&
      compareVersions(r.version, current) <= 0 &&
      (!lastSeen || compareVersions(r.version, lastSeen) > 0),
  )
}

/**
 * Whether to open the window on launch.
 *
 * Once per version, and only when there is something to show: a patch release
 * whose log says nothing should not interrupt anyone. An empty section counts
 * as nothing.
 */
export const shouldAnnounce = (
  releases: Release[],
  lastSeen: string,
  current: string,
): boolean =>
  lastSeen !== current && newSince(releases, lastSeen, current).some((r) => r.body !== '')
