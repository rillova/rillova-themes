/**
 * Déploie les sites de démonstration (chaque thème × chaque modèle de site) sur Cloudflare Pages, une
 * adresse par combinaison : https://<thème>-<modèle>-<étiquette>.rillova-demo.pages.dev. La console de
 * Rillova y lance son audit pour comparer la version en cours (étiquette « main ») à la version
 * publiée (étiquette « v0-1-4 »…). Déploiements d'aperçu : Cloudflare les sert avec
 * « X-Robots-Tag: noindex », ils ne sont jamais indexés.
 *
 * Usage : node scripts/demo-deploy.mjs <étiquette> (main, ou la version publiée : 0.1.4)
 * Variables : CLOUDFLARE_API_TOKEN (Pages : modification), CLOUDFLARE_ACCOUNT_ID.
 * Prérequis : paquets construits (npm run build). DEMO_ROOT : racine du code à construire (défaut :
 * ce dépôt).
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

export const PROJECT = 'rillova-demo'
export const THEMES = ['folio', 'labo', 'cocon']
export const MODELS = ['budget', 'comparator', 'roundups', 'reviews', 'niche']

/** Étiquette de branche : « main » ou « v0-1-4 » (Cloudflare n'accepte que lettres, chiffres et tirets). */
export function label(value) {
  if (value === 'main') return 'main'
  if (!/^\d+\.\d+\.\d+$/.test(value)) throw new Error(`Étiquette inattendue : ${value}`)
  return `v${value.replaceAll('.', '-')}`
}

export function alias(theme, model, value) {
  return `${theme}-${model}-${label(value)}`
}

const value = process.argv[2]
if (!value) {
  console.error('Usage : node scripts/demo-deploy.mjs <main|0.1.4>')
  process.exit(1)
}
// Racine du code à construire : celle de ce dépôt, ou DEMO_ROOT (code d'une version publiée, récupéré
// à son tag, plus ancien que ce script).
const ROOT = process.env.DEMO_ROOT ?? join(import.meta.dirname, '..')
const DEMO = join(ROOT, 'sites/demo')
const wrangler = (args) =>
  execFileSync('npx', ['--yes', 'wrangler@4', ...args], { cwd: ROOT, stdio: 'inherit' })

// Projet créé au premier déploiement (sa branche de production n'est jamais utilisée).
try {
  wrangler(['pages', 'project', 'create', PROJECT, '--production-branch=production'])
} catch {
  console.log(`Projet ${PROJECT} déjà présent.`)
}

for (const theme of THEMES) {
  for (const model of MODELS) {
    const branch = alias(theme, model, value)
    const env = {
      ...process.env,
      DEMO_THEME: theme,
      DEMO_MODEL: model,
      RILLOVA_SITE_URL: `https://${branch}.${PROJECT}.pages.dev`,
    }
    console.log(`\n=== Démo ${theme} × ${model} → ${env.RILLOVA_SITE_URL} ===`)
    execFileSync('npx', ['astro', 'build'], { cwd: DEMO, env, stdio: 'inherit' })
    wrangler([
      'pages',
      'deploy',
      join(DEMO, 'dist'),
      `--project-name=${PROJECT}`,
      `--branch=${branch}`,
      '--commit-dirty=true',
    ])
  }
}
