// @ts-check
import folio from '@rillova/theme-folio'
import { defineConfig } from 'astro/config'

// Le dépôt d'un site utilisateur ne contient que cette ligne de code : le thème (qui s'appuie sur
// @rillova/theme-core) fournit tout le reste (contrat §1). Ici, les données de démonstration ;
// DEMO_DATA pointe vers un autre dossier (ex : une copie avec une autre palette).
export default defineConfig({
  integrations: [folio({ dataDir: process.env.DEMO_DATA ?? '../../fixtures' })],
})
