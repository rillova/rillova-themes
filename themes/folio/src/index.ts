import { fileURLToPath } from 'node:url'
import rillovaTheme, { type ThemeOptions } from '@rillova/theme-core'
import type { AstroIntegration } from 'astro'

/** Fichiers du thème, lus dans src/ (et à la racine du paquet pour le manifeste et les réglages). */
const SRC = new URL(import.meta.url.includes('/dist/') ? '../src/' : './', import.meta.url)
const here = (path: string) => fileURLToPath(new URL(path, SRC))

/**
 * Folio : thème éditorial premium, esprit grand magazine. Présentation uniquement (contrat §6) ;
 * tout le reste vient de @rillova/theme-core.
 */
export default function folio(options: Pick<ThemeOptions, 'dataDir'> = {}): AstroIntegration {
  return rillovaTheme({
    ...options,
    components: {
      ProductCard: here('./components/ProductCard.astro'),
    },
    variants: { header: 'masthead', card: 'row' },
    styles: [here('./styles/folio.css')],
    settings: here('../theme.settings.json'),
    manifest: here('../rillova.theme.json'),
  })
}
