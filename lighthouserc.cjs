/**
 * Lighthouse CI sur le site de démonstration (contrat §9) : un thème ne sort que s'il atteint ces
 * seuils sur mobile (profil par défaut de Lighthouse) pour chaque type de page.
 */
const PORT = 4517
// Pages auditées : LH_PAGES (liste séparée par des virgules, fournie par scripts/lighthouse.mjs).
const pages = (process.env.LH_PAGES ?? '/').split(',')
// Trois passages par page, jugés sur le passage médian : un pic isolé (machine de CI froide, premier
// chargement de Chrome) ne fait pas échouer, une vraie régression oui.
const median = (options) => ['error', { ...options, aggregationMethod: 'median-run' }]

module.exports = {
  ci: {
    collect: {
      startServerCommand: `node scripts/serve.mjs sites/demo/dist ${PORT}`,
      startServerReadyPattern: 'Serveur prêt',
      url: pages.map((path) => `http://localhost:${PORT}${path}`),
      numberOfRuns: 3,
      settings: { chromeFlags: '--no-sandbox --headless=new' },
    },
    assert: {
      assertions: {
        'categories:performance': median({ minScore: 0.95 }),
        'categories:accessibility': median({ minScore: 1 }),
        'categories:best-practices': median({ minScore: 1 }),
        'categories:seo': median({ minScore: 1 }),
        // Core Web Vitals explicites : la note globale peut rester bonne malgré un décalage visible.
        'cumulative-layout-shift': median({ maxNumericValue: 0.1 }),
        'largest-contentful-paint': median({ maxNumericValue: 2500 }),
        'total-blocking-time': median({ maxNumericValue: 200 }),
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: `.lighthouseci/${process.env.DEMO_THEME ?? 'folio'}/${process.env.DEMO_MODEL ?? 'budget'}`,
    },
  },
}
