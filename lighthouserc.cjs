/**
 * Lighthouse CI sur le site de démonstration (contrat §9) : un thème ne sort que s'il atteint ces
 * seuils sur mobile (profil par défaut de Lighthouse) pour chaque type de page.
 */
const PORT = 4517
const pages = [
  '/',
  '/montres-running/',
  '/montres-running/altura-run-55/',
  '/meilleur/montres-running-moins-200-euros/',
  '/comparatif/velox-pace-3-vs-nordik-ignite-2/',
  '/guides/comment-choisir-sa-montre-de-running/',
]

module.exports = {
  ci: {
    collect: {
      startServerCommand: `node scripts/serve.mjs sites/demo/dist ${PORT}`,
      startServerReadyPattern: 'Serveur prêt',
      url: pages.map((path) => `http://localhost:${PORT}${path}`),
      numberOfRuns: 1,
      settings: { chromeFlags: '--no-sandbox --headless=new' },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.95 }],
        'categories:accessibility': ['error', { minScore: 1 }],
        'categories:best-practices': ['error', { minScore: 1 }],
        'categories:seo': ['error', { minScore: 1 }],
      },
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci' },
  },
}
