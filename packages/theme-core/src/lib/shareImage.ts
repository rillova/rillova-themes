import type { RoutedPage, SiteData } from './site'

/**
 * Produit dont l'image illustre la page (partage sur les réseaux, image de l'article) : le produit
 * testé, le premier d'une sélection, le premier produit lié d'un guide, le premier produit mis en
 * avant sur l'accueil, ou le premier produit illustré d'une catégorie.
 */
export function shareProduct(site: SiteData, routed: RoutedPage): string | undefined {
  const { page } = routed
  const illustrated = (id: string | undefined) =>
    id && (site.products.get(id)?.images.length ?? 0) > 0 ? id : undefined
  switch (page.type) {
    case 'product':
      return illustrated(page.product)
    case 'guide':
      return page.relatedProducts.find((id) => illustrated(id))
    case 'home':
      return page.featured.products.find((id) => illustrated(id))
    case 'category':
      return [...site.products.entries()].find(
        ([id, product]) => product.category === page.category && illustrated(id),
      )?.[0]
    default:
      return 'items' in page
        ? [...page.items].sort((a, b) => a.rank - b.rank).find((i) => illustrated(i.product))
            ?.product
        : undefined
  }
}

/** Adresse de l'image du produit qui illustre la page (relative au site), s'il y en a une. */
export function shareImageUrl(site: SiteData, routed: RoutedPage): string | undefined {
  const id = shareProduct(site, routed)
  return id ? site.products.get(id)?.images[0]?.url : undefined
}
