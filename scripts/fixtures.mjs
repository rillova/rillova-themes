/**
 * Assemble les données de démonstration d'un modèle de site (comparator, budget, roundups, reviews,
 * niche) : catalogue commun + pages communes + configuration et accueil propres au modèle, dans un
 * dossier qui a exactement la forme du dépôt d'un utilisateur.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures')
export const MODELS = ['budget', 'comparator', 'roundups', 'reviews', 'niche']

export function assembleFixtures(model, outDir) {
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
  return out
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(assembleFixtures(process.argv[2] ?? 'budget', process.argv[3]))
}
