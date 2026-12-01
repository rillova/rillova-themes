/**
 * Assemble les données de démonstration d'un modèle de site (comparator, budget, roundups, reviews,
 * niche) : catalogue commun + pages communes + configuration et accueil propres au modèle, dans un
 * dossier qui a exactement la forme du dépôt d'un utilisateur. `theme` : thème choisi dans
 * site.config.json, avec sa première palette (sinon celui des données, Folio).
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures')
export const MODELS = ['budget', 'comparator', 'roundups', 'reviews', 'niche']

export function assembleFixtures(model, outDir, theme) {
  if (!MODELS.includes(model)) throw new Error(`Modèle inconnu : ${model} (${MODELS.join(', ')})`)
  // Un dossier par processus : des builds ou des tests en parallèle ne se marchent pas dessus.
  const out =
    outDir ??
    join(FIXTURES, '..', 'node_modules', '.cache', 'rillova-fixtures', `${process.pid}`, model)
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  cpSync(join(FIXTURES, 'catalog'), out, { recursive: true })
  cpSync(join(FIXTURES, 'pages-common'), join(out, 'pages'), { recursive: true })
  const site = join(FIXTURES, 'sites', model)
  if (!existsSync(site)) throw new Error(`Données absentes pour le modèle ${model}`)
  cpSync(site, out, { recursive: true })
  if (theme) {
    const manifest = join(FIXTURES, '..', 'themes', theme, 'rillova.theme.json')
    if (!existsSync(manifest)) throw new Error(`Thème inconnu : ${theme}`)
    const preset = JSON.parse(readFileSync(manifest, 'utf8')).presets?.[0]?.id
    const configFile = join(out, 'site.config.json')
    const config = JSON.parse(readFileSync(configFile, 'utf8'))
    config.theme = { id: theme, ...(preset ? { preset } : {}), settings: {} }
    writeFileSync(configFile, JSON.stringify(config, null, 2))
  }
  return out
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(assembleFixtures(process.argv[2] ?? 'budget', process.argv[3], process.argv[4]))
}
