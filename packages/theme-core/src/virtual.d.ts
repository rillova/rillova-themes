declare module 'virtual:rillova/client' {
  /** Scripts du site compilés (consentement, filtres, sommaire), servis sous /_rl/site.js. */
  export const site: string
}

declare module 'virtual:rillova/options' {
  /** Empreintes de contenu (?v=) des scripts /_rl/ et des images de marque ; vide si absent. */
  export const versions: { js: string; site: string; logo: string; favicon: string }
  export const dataDir: string
  export const variants: {
    header: 'masthead' | 'bar' | 'classic'
    card: 'stacked' | 'row' | 'compact'
  }
  /** Couleurs de l'icône d'onglet générée (fond : couleur principale ; texte lisible). */
  export const favicon: { background: string; text: string }
}

declare module 'virtual:rillova/components' {
  import type { AstroComponentFactory } from 'astro/runtime/server/index.js'
  export const Layout: AstroComponentFactory
  export const Header: AstroComponentFactory
  export const Footer: AstroComponentFactory
  export const ProductCard: AstroComponentFactory
  export const ComparisonTable: AstroComponentFactory
  export const OfferButtons: AstroComponentFactory
  export const RatingBox: AstroComponentFactory
  export const ProsCons: AstroComponentFactory
}

declare module 'virtual:rillova/styles' {}
