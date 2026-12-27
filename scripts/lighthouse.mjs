/**
 * Lighthouse sur chaque modèle de site de démonstration (contrat §9) : le site est construit pour le
 * modèle, puis audité (accueil + pages phares). S'arrête au premier modèle qui n'atteint pas les
 * seuils de lighthouserc.cjs.
 */
import { execSync } from 'node:child_process'

const PAGES = {
  budget: [
    '/',
    '/categorie-exemple/',
    '/categorie-exemple/produit-alpha/',
    '/meilleur/selection-moins-200-euros/',
    '/comparatif/produit-beta-vs-produit-gamma/',
    '/guides/comment-bien-choisir/',
  ],
  comparator: ['/', '/comparatif/produit-beta-vs-produit-gamma/'],
  roundups: ['/', '/meilleur/meilleurs-produits/'],
  reviews: ['/', '/categorie-exemple/produit-beta/'],
  niche: ['/', '/categorie-exemple/produit-beta/'],
}

const only = process.argv[2]
for (const [model, pages] of Object.entries(PAGES)) {
  if (only && only !== model) continue
  const env = {
    ...process.env,
    DEMO_MODEL: model,
    RILLOVA_SITE_URL: 'http://localhost:4517',
    LH_PAGES: pages.join(','),
  }
  console.log(
    `\n=== Lighthouse : ${env.DEMO_THEME ?? 'folio'}, modèle ${model} (${pages.length} pages) ===`,
  )
  execSync('npm run build -w rillova-demo-site', { env, stdio: 'inherit' })
  execSync('npx lhci autorun', { env, stdio: 'inherit' })
}
