// @ts-check
import cocon from '@rillova/theme-cocon'
import folio from '@rillova/theme-folio'
import labo from '@rillova/theme-labo'
import sceau from '@rillova/theme-sceau'
import verdict from '@rillova/theme-verdict'
import { defineConfig } from 'astro/config'
import { assembleFixtures } from '../../scripts/fixtures.mjs'

// Le dépôt d'un site utilisateur ne contient que cette ligne de code : le thème (qui s'appuie sur
// @rillova/theme-core) fournit tout le reste (contrat §1). Ici, les données de démonstration du
// modèle DEMO_MODEL (budget par défaut), ou le dossier DEMO_DATA ; thème DEMO_THEME (folio par
// défaut).

const THEMES = { folio, labo, cocon, verdict, sceau }
const theme = THEMES[/** @type {keyof typeof THEMES} */ (process.env.DEMO_THEME ?? 'folio')]
if (!theme) throw new Error(`DEMO_THEME inconnu : ${process.env.DEMO_THEME}`)
const dataDir =
  process.env.DEMO_DATA ??
  assembleFixtures(process.env.DEMO_MODEL ?? 'budget', undefined, process.env.DEMO_THEME)

export default defineConfig({
  integrations: [theme({ dataDir })],
})
