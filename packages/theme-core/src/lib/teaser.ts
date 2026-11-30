import type { Page, Product } from '../schemas'
import type { SiteData } from './site'

/**
 * Produit qui illustre une page (accueil, articles liés) : le produit testé, le premier d'une
 * sélection, le premier cité par un guide ; seulement s'il a une offre sur le marché de la page.
 */
export function illustration(site: SiteData, page: Page, market: string): Product | undefined {
  const candidates =
    page.type === 'product'
      ? [page.product]
      : 'items' in page
        ? [...page.items].sort((a, b) => a.rank - b.rank).map((item) => item.product)
        : page.type === 'guide'
          ? page.relatedProducts
          : []
  for (const reference of candidates) {
    const product = site.products.get(reference)
    if (product && (product.offers[market]?.length ?? 0) > 0) return product
  }
  return undefined
}
