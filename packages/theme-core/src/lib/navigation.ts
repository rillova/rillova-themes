/**
 * Disposition du menu principal selon la longueur de ses libellés : sur la ligne du nom du site
 * quand il tient, sinon sur sa propre ligne, sous le nom du site. Jamais de libellé coupé ni de menu
 * sur deux lignes à droite (calcul au build, aucun JavaScript).
 */
export type NavigationLayout = 'inline' | 'stacked'

/** Au-delà : la ligne du nom du site ne suffit plus sur un écran de bureau courant. */
const INLINE_MAX_ITEMS = 5
const INLINE_MAX_CHARS = 56

export function navigationLayout(labels: string[]): NavigationLayout {
  const chars = labels.reduce((total, label) => total + label.length, 0)
  return labels.length > INLINE_MAX_ITEMS || chars > INLINE_MAX_CHARS ? 'stacked' : 'inline'
}
