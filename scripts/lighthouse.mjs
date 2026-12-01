/**
 * Lighthouse sur chaque modèle de site de démonstration (contrat §9) : le site est construit pour le
 * modèle, puis audité (accueil + pages phares). S'arrête au premier modèle qui n'atteint pas les
 * seuils de lighthouserc.cjs.
 */
import { execSync } from 'node:child_process'

const PAGES = {
  budget: [
    '/',
    '/montres-running/',
    '/montres-running/altura-run-55/',
    '/meilleur/montres-running-moins-200-euros/',
    '/comparatif/velox-pace-3-vs-nordik-ignite-2/',
    '/guides/comment-choisir-sa-montre-de-running/',
  ],
  comparator: ['/', '/comparatif/velox-pace-3-vs-nordik-ignite-2/'],
  roundups: ['/', '/meilleur/meilleures-montres-trail/'],
  reviews: ['/', '/montres-running/velox-pace-3/'],
  niche: ['/', '/montres-running/velox-pace-3/'],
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
