import { z } from 'zod'
import { inlineText, isoDate, locale, priceMinor, productRef, slug } from './common'
import { richContent } from './content'

/** Champs communs à tous les types de pages (contrat §3.4). */
const common = {
  id: slug,
  locale,
  /** Même valeur pour les versions d'une page dans chaque langue (hreflang, sélecteur de langue). */
  translationKey: slug,
  slug: z.union([slug, z.literal('')]),
  title: z.string().min(1).max(120),
  metaTitle: z.string().min(1).max(70),
  metaDescription: z.string().min(50).max(170),
  author: slug.optional(),
  publishedAt: isoDate,
  updatedAt: isoDate,
  noindex: z.boolean().optional(),
  /** Anciens slugs : redirections 301 directes vers l'URL actuelle. */
  previousSlugs: z.array(slug).max(20).optional(),
}

const faq = z
  .array(z.object({ question: z.string().min(1).max(300), answer: inlineText(3000) }))
  .max(20)

/** Ligne d'une sélection : le produit, son rang, son badge et ce que la page dit de lui. */
const selectionItem = z.object({
  product: productRef,
  rank: z.number().int().min(1).max(50),
  badge: z.string().max(40).optional(),
  bestFor: z.string().max(80).optional(),
  review: richContent,
  verdict: inlineText(1000),
})

const comparisonColumn = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('price') }),
  z.object({ kind: z.literal('rating') }),
  z.object({ kind: z.literal('attribute'), attribute: slug.max(80) }),
  z.object({ kind: z.literal('field'), field: z.literal('bestFor'), label: z.string().max(40) }),
])

/** Blocs partagés par les pages de sélection (top, budget, comparatif, catégorie). */
const selection = {
  summary: inlineText(600),
  quickPicks: z
    .array(
      z.object({ product: productRef, badge: z.string().min(1).max(40), reason: inlineText(300) }),
    )
    .max(5),
  comparisonTable: z.object({ columns: z.array(comparisonColumn).min(1).max(8) }).optional(),
  items: z.array(selectionItem).min(1).max(30),
  useCases: z
    .array(
      z.object({
        title: z.string().min(1).max(100),
        products: z.array(productRef).min(1).max(5),
        text: inlineText(1500),
      }),
    )
    .max(8),
  buyingCriteria: z
    .array(z.object({ title: z.string().min(1).max(100), text: inlineText(2000) }))
    .max(10),
  faq,
  verdict: inlineText(2000),
}

/** Rangs uniques et produits distincts dans une sélection. */
const uniqueItems = (items: { product: string; rank: number }[]) =>
  new Set(items.map((i) => i.rank)).size === items.length &&
  new Set(items.map((i) => i.product)).size === items.length

const home = z.object({
  ...common,
  type: z.literal('home'),
  hero: z.object({ title: z.string().min(1).max(120), text: inlineText(400) }),
  intro: richContent,
  featured: z.object({
    categories: z.array(slug).max(12),
    pages: z.array(slug).max(12),
    products: z.array(productRef).max(12),
  }),
})

const category = z.object({
  ...common,
  type: z.literal('category'),
  category: slug,
  intro: richContent,
  sort: z.enum(['rank', 'price', 'rating']),
  filters: z.array(slug.max(80)).max(8),
  faq,
})

const product = z.object({
  ...common,
  type: z.literal('product'),
  product: productRef,
  intro: inlineText(1500),
  review: richContent,
  /** Comment le produit a été évalué (preuve de première main, attendue par Google). */
  testMethod: inlineText(2000).optional(),
  alternatives: z.array(z.object({ product: productRef, reason: inlineText(300) })).max(6),
  verdict: inlineText(2000),
  faq,
})

const comparison = z
  .object({
    ...common,
    type: z.literal('comparison'),
    ...selection,
    winnerByUseCase: z
      .array(
        z.object({
          useCase: z.string().min(1).max(100),
          product: productRef,
          reason: inlineText(500),
        }),
      )
      .max(8),
  })
  .refine(
    (p) => p.items.length >= 2 && p.items.length <= 4,
    'un comparatif porte sur 2 à 4 produits',
  )
  .refine((p) => uniqueItems(p.items), 'rangs et produits uniques')

const roundup = z
  .object({ ...common, type: z.literal('roundup'), ...selection })
  .refine((p) => uniqueItems(p.items), 'rangs et produits uniques')

/** « Les meilleurs X à moins de Y » : le plafond est vérifié au build contre les prix du marché. */
const budget = z
  .object({
    ...common,
    type: z.literal('budget'),
    category: slug,
    maxPrice: priceMinor,
    ...selection,
  })
  .refine((p) => uniqueItems(p.items), 'rangs et produits uniques')

const guide = z.object({
  ...common,
  type: z.literal('guide'),
  content: richContent,
  relatedProducts: z.array(productRef).max(12),
  relatedPages: z.array(slug).max(12),
  faq,
})

const page = z.object({ ...common, type: z.literal('page'), content: richContent })

const legal = z.object({
  ...common,
  type: z.literal('legal'),
  legalType: z.enum(['notice', 'privacy', 'affiliation', 'cookies']),
  content: richContent,
})

/** pages/<locale>/<slug>.json : un des types de pages du contrat (§4). */
export const pageSchema = z.union([
  home,
  category,
  product,
  comparison,
  roundup,
  budget,
  guide,
  page,
  legal,
])

export const PAGE_TYPES = [
  'home',
  'category',
  'product',
  'comparison',
  'roundup',
  'budget',
  'guide',
  'page',
  'legal',
] as const

export type Page = z.infer<typeof pageSchema>
export type PageType = (typeof PAGE_TYPES)[number]
