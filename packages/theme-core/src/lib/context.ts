import { dataDir } from 'virtual:rillova/options'
import { dictionary } from '../i18n'
import { type RoutedPage, type SiteData, loadSite } from './site'

let cached: SiteData | undefined

/** Données du site, chargées une seule fois par build. */
export function site(): SiteData {
  cached ??= loadSite(dataDir)
  return cached
}

/** Ce dont tout composant a besoin pour une page : données, langue, marché, textes d'interface. */
export function pageContext(routed: RoutedPage) {
  const data = site()
  return {
    site: data,
    routed,
    page: routed.page,
    locale: routed.page.locale,
    language: routed.language,
    market: routed.market,
    fallback: data.defaultLanguage,
    t: dictionary(routed.language),
  }
}

export type PageContext = ReturnType<typeof pageContext>
