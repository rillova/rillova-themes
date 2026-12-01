import { fileURLToPath } from 'node:url'
import rillovaTheme, { type ThemeOptions } from '@rillova/theme-core'
import type { AstroIntegration } from 'astro'

/** Fichiers du thème, lus dans src/ (et à la racine du paquet pour le manifeste et les réglages). */
const SRC = new URL(import.meta.url.includes('/dist/') ? '../src/' : './', import.meta.url)
const here = (path: string) => fileURLToPath(new URL(path, SRC))

/**
 * Labo : thème moderne orienté données (mesures, chiffres, comparatifs). Présentation uniquement (contrat §6) ;
 * tout le reste vient de @rillova/theme-core.
 */
export default function labo(options: Pick<ThemeOptions, 'dataDir'> = {}): AstroIntegration {
  return rillovaTheme({
    ...options,
    components: {
      Header: here('./components/Header.astro'),
      Footer: here('./components/Footer.astro'),
      ProductCard: here('./components/ProductCard.astro'),
    },
    styles: [here('./styles/labo.css')],
    settings: here('../theme.settings.json'),
    manifest: here('../rillova.theme.json'),
  })
}
