#!/usr/bin/env node
/**
 * Publie une version de Cairn.
 *
 *   node outils/version.mjs patch|minor|major|x.y.z [--no-commit]
 *   (depuis app/ : pnpm release minor)
 *
 * Le numéro vit dans trois fichiers — `app/package.json`, `tauri.conf.json`,
 * `Cargo.toml` (et `Cargo.lock` qui le recopie) — et rien ne les lie que ce
 * script. `changelog.test.ts` vérifie qu'ils ne divergent pas.
 *
 * Dans `CHANGELOG.md`, la section « Non publié » devient celle de la version,
 * datée du jour, et une section « Non publié » vide repart au-dessus. Puis un
 * commit « Version x.y.z » et une étiquette annotée `vx.y.z`. Rien n'est
 * poussé : publier reste un geste à part.
 *
 * Refuse de tourner sur un arbre de travail modifié, sur une section
 * « Non publié » vide, et sur une version déjà étiquetée.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FILES = {
  changelog: join(ROOT, 'CHANGELOG.md'),
  pkg: join(ROOT, 'app/package.json'),
  tauri: join(ROOT, 'app/src-tauri/tauri.conf.json'),
  cargo: join(ROOT, 'app/src-tauri/Cargo.toml'),
  lock: join(ROOT, 'app/src-tauri/Cargo.lock'),
}
const UNRELEASED = '## [Non publié]'

const fail = (message) => {
  console.error(`✗ ${message}`)
  process.exit(1)
}
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
const read = (f) => readFileSync(f, 'utf8')

const [wanted, ...flags] = process.argv.slice(2)
const commit = !flags.includes('--no-commit')
if (!wanted) fail('usage : version.mjs patch|minor|major|x.y.z [--no-commit]')

const current = JSON.parse(read(FILES.pkg)).version
const [major, minor, patch] = current.split('.').map(Number)
const next =
  wanted === 'major'
    ? `${major + 1}.0.0`
    : wanted === 'minor'
      ? `${major}.${minor + 1}.0`
      : wanted === 'patch'
        ? `${major}.${minor}.${patch + 1}`
        : wanted
if (!/^\d+\.\d+\.\d+$/.test(next)) fail(`« ${wanted} » n'est pas une version`)

const cmp = (a, b) => {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  return pa[0] - pb[0] || pa[1] - pb[1] || pa[2] - pb[2]
}
// Égale à l'actuelle n'est permis que pour publier celle-ci une première fois.
if (cmp(next, current) < 0) fail(`${next} est antérieure à ${current}`)
if (git('tag', '--list', `v${next}`)) fail(`v${next} existe déjà`)
if (git('status', '--porcelain')) fail("l'arbre de travail n'est pas propre")

/* ---------------------------------------------------------- le journal */

const log = read(FILES.changelog)
const start = log.indexOf(UNRELEASED)
if (start < 0) fail(`« ${UNRELEASED} » manque dans CHANGELOG.md`)
const after = start + UNRELEASED.length
const end = log.indexOf('\n## [', after)
const body = log.slice(after, end < 0 ? undefined : end).trim()
if (!body) fail('la section « Non publié » est vide : rien à publier')

const today = new Date().toLocaleDateString('sv-SE') // AAAA-MM-JJ, heure locale
writeFileSync(
  FILES.changelog,
  `${log.slice(0, after)}\n\n## [${next}] — ${today}${log.slice(after)}`,
)

/* ------------------------------------------------------ les manifestes */

const replaceOnce = (file, pattern, label) => {
  const text = read(file)
  if (!pattern.test(text)) fail(`numéro introuvable dans ${label}`)
  writeFileSync(file, text.replace(pattern, (_, head) => `${head}${next}"`))
}
replaceOnce(FILES.pkg, /("version":\s*")[^"]+"/, 'package.json')
replaceOnce(FILES.tauri, /("version":\s*")[^"]+"/, 'tauri.conf.json')
replaceOnce(FILES.cargo, /(\[package\][^[]*?\nversion\s*=\s*")[^"]+"/, 'Cargo.toml')
const crate = /\[package\][^[]*?\nname\s*=\s*"([^"]+)"/.exec(read(FILES.cargo))?.[1]
replaceOnce(
  FILES.lock,
  new RegExp(`(name = "${crate}"\\nversion = ")[^"]+"`),
  'Cargo.lock',
)

/* ------------------------------------------------------------- Git */

if (commit) {
  git('add', ...Object.values(FILES))
  git('commit', '-m', `Version ${next}`)
  git('tag', '-a', `v${next}`, '-m', `Cairn ${next}`)
  console.log(`✓ Cairn ${next} — commit et étiquette v${next} posés.`)
  console.log('  Rien n’est poussé : git push --follow-tags quand ce sera voulu.')
} else {
  console.log(`✓ Cairn ${next} — fichiers mis à jour, rien n'est commité.`)
  console.log(`  Puis : git commit, et git tag -a v${next} -m "Cairn ${next}".`)
}
