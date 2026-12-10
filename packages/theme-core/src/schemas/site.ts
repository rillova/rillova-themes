import { z } from 'zod'
import { httpsUrl, isoDate, locale, slug } from './common'
import { program } from './catalog'

const navigationItem = z.object({
  label: z.string().min(1).max(60),
  /** Identifiant de la page cible (champ `id` d'une page). */
  page: slug,
})

/** site.config.json : configuration du site, écrite par Rillova. */
export const siteConfig = z.object({
  contractVersion: z.literal(1),
  name: z.string().min(1).max(100),
  /** Origine publique du site (canonical, sitemap) : https://domaine.tld, sans chemin. */
  domain: z.string().regex(/^https:\/\/[a-z0-9.-]+(:\d+)?$/, 'origine https:// sans chemin'),
  locales: z.object({
    default: locale,
    others: z.array(locale).max(20),
  }),
  /** Modèle de site (préréglage : accueil, navigation, types de pages mis en avant). */
  model: z.enum(['comparator', 'budget', 'roundups', 'reviews', 'niche']),
  theme: z.object({
    id: slug,
    variant: slug.optional(),
    preset: slug.optional(),
    /** Réglages de personnalisation, validés par le theme.settings.json du thème. */
    settings: z.record(z.string().max(80), z.union([z.string().max(200), z.number(), z.boolean()])),
  }),
  navigation: z.record(locale, z.array(navigationItem).max(12)),
  programs: z.array(program).max(50),
  /**
   * Logo et icône d'onglet fournis par l'utilisateur, contrôlés et écrits par Rillova dans public/brand/
   * (chemins fixes : aucune adresse libre). Absents : nom du site en texte et icône générée.
   */
  brand: z
    .object({
      logo: z
        .object({
          src: z.enum(['/brand/logo.svg', '/brand/logo.png']),
          width: z.number().int().min(1).max(2000),
          height: z.number().int().min(1).max(2000),
        })
        .optional(),
      favicon: z.object({ src: z.enum(['/brand/favicon.svg', '/brand/favicon.png']) }).optional(),
    })
    .optional(),
  /** Mesure d'audience : Cloudflare Web Analytics par défaut (sans cookie, sans bandeau). */
  analytics: z.object({
    cloudflare: z.string().max(100).optional(),
    ga4: z
      .string()
      .regex(/^G-[A-Z0-9]{4,20}$/)
      .optional(),
    clarity: z
      .string()
      .regex(/^[a-z0-9]{6,20}$/)
      .optional(),
  }),
  /** Mention d'affiliation : pied de page par défaut ; ligne en haut de page en option. */
  affiliateDisclosure: z.object({ footer: z.literal(true), topOfPage: z.boolean() }),
  authors: z.array(slug).max(50),
  legal: z.object({
    publisher: z.string().min(1).max(200),
    address: z.string().min(1).max(500),
    contact: z.string().min(1).max(320),
    director: z.string().min(1).max(200),
    host: z.string().min(1).max(300),
  }),
  social: z.array(httpsUrl).max(10),
  pricesUpdatedAt: isoDate,
})

export type SiteConfig = z.infer<typeof siteConfig>
