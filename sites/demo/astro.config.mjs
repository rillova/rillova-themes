// @ts-check
import rillovaTheme from '@rillova/theme-core'
import { defineConfig } from 'astro/config'

// Le dépôt d'un site utilisateur ne contient que cette ligne de code : le reste est fourni par le
// thème (contrat §1). Ici, les données de démonstration du dépôt des thèmes.
export default defineConfig({
  integrations: [rillovaTheme({ dataDir: '../../fixtures' })],
})
