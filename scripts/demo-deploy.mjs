/**
 * Déploie les sites de démonstration (chaque thème × chaque modèle de site) sur Cloudflare Pages, une
 * adresse par combinaison : https://<thème>-<modèle>-<étiquette>.rillova-demo.pages.dev. La console de
 * Rillova y lance son audit pour comparer la version en cours (étiquette « main ») à la version
 * publiée (étiquette « v0-1-4 »…). Déploiements d'aperçu : Cloudflare les sert avec
 * « X-Robots-Tag: noindex », ils ne sont jamais indexés ; supprimés au bout de 4 h (demo-cleanup.mjs).
 *
 * Usage : node scripts/demo-deploy.mjs <build|deploy> <étiquette> [thème] (étiquette : main, ou la
 * version publiée 0.1.4 ; tous les thèmes si le thème n'est pas précisé). Deux temps séparés : « build »
 * construit chaque démo dans .demo-out/ sans aucun secret ; « deploy » ne fait que les envoyer sur
 * Cloudflare (seule étape qui reçoit le jeton), avec une version de wrangler figée.
 * Variables (deploy seulement) : CLOUDFLARE_API_TOKEN (Pages : modification), CLOUDFLARE_ACCOUNT_ID.
 * Prérequis : paquets construits (npm run build). DEMO_ROOT : racine du code à construire (défaut :
 * ce dépôt).
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

export const PROJECT = 'rillova-demo'
export const THEMES = ['folio', 'labo', 'cocon', 'verdict', 'sceau']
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

export const WRANGLER = 'wrangler@4.172.0'

const [mode, value, only] = process.argv.slice(2)
if (!['build', 'deploy'].includes(mode) || !value) {
  console.error('Usage : node scripts/demo-deploy.mjs <build|deploy> <main|0.1.4> [thème]')
  process.exit(1)
}
if (only && !THEMES.includes(only)) {
  console.error(`Thème inconnu : ${only}`)
  process.exit(1)
}
// Racine du code à construire : celle de ce dépôt, ou DEMO_ROOT (code d'une version publiée, récupéré
// à son tag, plus ancien que ce script).
const ROOT = process.env.DEMO_ROOT ?? join(import.meta.dirname, '..')
const DEMO = join(ROOT, 'sites/demo')
const OUT = join(ROOT, '.demo-out')
const combos = (only ? [only] : THEMES).flatMap((theme) =>
  MODELS.map((model) => ({ theme, model, branch: alias(theme, model, value) })),
)

if (mode === 'build') {
  for (const { theme, model, branch } of combos) {
    const env = {
      ...process.env,
      DEMO_THEME: theme,
      DEMO_MODEL: model,
      RILLOVA_SITE_URL: `https://${branch}.${PROJECT}.pages.dev`,
    }
    console.log(`\n=== Démo ${theme} × ${model} → ${env.RILLOVA_SITE_URL} ===`)
    execFileSync('npx', ['astro', 'build', '--outDir', join(OUT, branch)], {
      cwd: DEMO,
      env,
      stdio: 'inherit',
    })
  }
} else {
  // Version figée, scripts d'installation désactivés : rien d'autre que wrangler ne voit le jeton.
  const env = { ...process.env, npm_config_ignore_scripts: 'true' }
  const wrangler = (args) =>
    execFileSync('npx', ['--yes', WRANGLER, ...args], { cwd: ROOT, env, stdio: 'inherit' })
  // Projet créé au premier déploiement (sa branche de production n'est jamais utilisée).
  try {
    wrangler(['pages', 'project', 'create', PROJECT, '--production-branch=production'])
  } catch {
    console.log(`Projet ${PROJECT} déjà présent.`)
  }
  for (const { branch } of combos) {
    wrangler([
      'pages',
      'deploy',
      join(OUT, branch),
      `--project-name=${PROJECT}`,
      `--branch=${branch}`,
      '--commit-dirty=true',
    ])
  }
}
