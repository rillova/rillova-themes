// @ts-check
import folio from '@rillova/theme-folio'
import { defineConfig } from 'astro/config'
import { assembleFixtures } from '../../scripts/fixtures.mjs'

// Le dépôt d'un site utilisateur ne contient que cette ligne de code : le thème (qui s'appuie sur
// @rillova/theme-core) fournit tout le reste (contrat §1). Ici, les données de démonstration du
// modèle DEMO_MODEL (budget par défaut), ou le dossier DEMO_DATA.
const dataDir = process.env.DEMO_DATA ?? assembleFixtures(process.env.DEMO_MODEL ?? 'budget')

export default defineConfig({
  integrations: [folio({ dataDir })],
})
