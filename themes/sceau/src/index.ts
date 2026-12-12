import { fileURLToPath } from 'node:url'
import rillovaTheme, { type ThemeOptions } from '@rillova/theme-core'
import type { AstroIntegration } from 'astro'

/** Fichiers du thème, lus dans src/ (et à la racine du paquet pour le manifeste et les réglages). */
const SRC = new URL(import.meta.url.includes('/dist/') ? '../src/' : './', import.meta.url)
const here = (path: string) => fileURLToPath(new URL(path, SRC))

/**
 * Sceau : recommandation qui rassure (maison, cuisine, beauté, famille, bien-être) : label clair, méthode et auteur en vue, lecture mobile d'abord. Présentation uniquement (contrat §6) ;
 * tout le reste vient de @rillova/theme-core.
 */
export default function sceau(options: Pick<ThemeOptions, 'dataDir'> = {}): AstroIntegration {
  return rillovaTheme({
    ...options,
    variants: { header: 'classic', card: 'stacked' },
    styles: [here('./styles/sceau.css')],
    settings: here('../theme.settings.json'),
    manifest: here('../rillova.theme.json'),
  })
}
