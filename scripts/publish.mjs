/**
 * Publication sur npm de @rillova/theme-core et des thèmes, dans l'ordre (le core d'abord, les
 * thèmes en dépendent). Seules les versions absentes du registre sont publiées : relancer le script
 * ne republie rien. Avant toute publication, vérifie que chaque thème dépend de la version courante
 * du core (sinon un site installerait un thème avec un ancien core).
 *
 * Usage : node scripts/publish.mjs <dossier> : prépare dans <dossier> les paquets (.tgz) des versions
 * absentes du registre, numérotés dans l'ordre de publication (01-core d'abord). La publication
 * elle-même (`npm publish` de ces fichiers, authentifiée par OIDC) a lieu dans un job séparé du
 * workflow, qui seul reçoit le droit de publier et n'exécute aucun code du dépôt ni de ses dépendances.
 * Jamais de provenance : npm ne l'accepte que depuis un dépôt public, et ce dépôt est privé (la
 * provenance publierait d'ailleurs son nom et ses commits).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const outDir = process.argv[2]
if (!outDir) {
  console.error('Usage : node scripts/publish.mjs <dossier des paquets>')
  process.exit(1)
}

const read = (dir) => ({
  dir,
  ...JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8')),
})
const core = read('packages/theme-core')
const themes = readdirSync(join(ROOT, 'themes')).map((name) => read(join('themes', name)))

const problems = themes
  .filter((theme) => theme.dependencies?.[core.name] !== core.version)
  .map(
    (theme) =>
      `${theme.name} dépend de ${core.name}@${theme.dependencies?.[core.name]} au lieu de ${core.version}`,
  )
if (problems.length > 0) {
  console.error(`Publication refusée :\n- ${problems.join('\n- ')}`)
  process.exit(1)
}

/** Version déjà présente sur le registre ? (npm view échoue si le paquet n'existe pas encore) */
function published(name, version) {
  try {
    return (
      execFileSync('npm', ['view', `${name}@${version}`, 'version'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim().length > 0
    )
  } catch {
    return false
  }
}

mkdirSync(outDir, { recursive: true })
let order = 0
for (const pkg of [core, ...themes]) {
  if (pkg.private) continue
  if (published(pkg.name, pkg.version)) {
    console.log(`= ${pkg.name}@${pkg.version} déjà publié`)
    continue
  }
  const packed = execFileSync(
    'npm',
    ['pack', '--workspace', pkg.name, '--pack-destination', outDir, '--json', '--ignore-scripts'],
    { cwd: ROOT, encoding: 'utf8' },
  )
  const file = JSON.parse(packed)[0].filename
  order += 1
  renameSync(join(outDir, file), join(outDir, `${String(order).padStart(2, '0')}-${file}`))
  console.log(`→ ${pkg.name}@${pkg.version} prêt à publier`)
}
