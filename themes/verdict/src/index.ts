import { fileURLToPath } from 'node:url'
import rillovaTheme, { type ThemeOptions } from '@rillova/theme-core'
import type { AstroIntegration } from 'astro'

/** Fichiers du thème, lus dans src/ (et à la racine du paquet pour le manifeste et les réglages). */
const SRC = new URL(import.meta.url.includes('/dist/') ? '../src/' : './', import.meta.url)
const here = (path: string) => fileURLToPath(new URL(path, SRC))

/**
 * Verdict : banc d'essai qui tranche (tech, électroménager, bricolage, auto-moto) : verdict, note et « notre choix » lisibles d'un coup d'œil. Présentation uniquement (contrat §6) ;
 * tout le reste vient de @rillova/theme-core.
 */
export default function verdict(options: Pick<ThemeOptions, 'dataDir'> = {}): AstroIntegration {
  return rillovaTheme({
    ...options,
    variants: { header: 'bar', card: 'row' },
    styles: [here('./styles/verdict.css')],
    settings: here('../theme.settings.json'),
    manifest: here('../rillova.theme.json'),
  })
}
