import { z } from 'zod'
import { httpsUrl, inlineText, localPath, productRef } from './common'

/**
 * Contenu riche : une suite de blocs pris dans une liste blanche (contrat §5). Un bloc inconnu est
 * refusé par la validation, chez Rillova (avant commit) comme au build du site.
 */
const heading = z.object({
  type: z.literal('heading'),
  /** H1 = titre de la page : les blocs commencent au H2. */
  level: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  text: z.string().min(1).max(200),
})

const paragraph = z.object({ type: z.literal('paragraph'), text: inlineText(5000) })

const list = z.object({
  type: z.literal('list'),
  ordered: z.boolean(),
  items: z.array(inlineText(1000)).min(1).max(50),
})

const quote = z.object({
  type: z.literal('quote'),
  text: inlineText(2000),
  cite: z.string().max(200).optional(),
})

/** Image du dépôt (chemin local) ou distante ; `alt` obligatoire, dimensions imposées. */
const image = z.object({
  type: z.literal('image'),
  src: z.union([httpsUrl, localPath]),
  alt: z.string().min(1).max(250),
  width: z.number().int().min(1).max(10000),
  height: z.number().int().min(1).max(10000),
  caption: z.string().max(300).optional(),
})

const table = z.object({
  type: z.literal('table'),
  caption: z.string().max(200).optional(),
  header: z.array(z.string().max(200)).min(1).max(10),
  rows: z
    .array(z.array(inlineText(500).or(z.literal(''))))
    .min(1)
    .max(100),
})

const callout = z.object({
  type: z.literal('callout'),
  tone: z.enum(['info', 'tip', 'warning']),
  text: inlineText(2000),
})

const productCard = z.object({ type: z.literal('productCard'), product: productRef })

const productGrid = z.object({
  type: z.literal('productGrid'),
  products: z.array(productRef).min(1).max(24),
})

/** Tableau comparatif calculé depuis les caractéristiques typées du catalogue. */
const comparisonTable = z.object({
  type: z.literal('comparisonTable'),
  products: z.array(productRef).min(2).max(12),
  attributes: z.array(z.string().min(1).max(80)).min(1).max(12),
  showPrice: z.boolean(),
})

const ctaButton = z.object({
  type: z.literal('ctaButton'),
  product: productRef,
  label: z.string().max(60).optional(),
})

const prosCons = z.object({ type: z.literal('prosCons'), product: productRef })

const ratingBox = z.object({ type: z.literal('ratingBox'), product: productRef })

const faq = z.object({
  type: z.literal('faq'),
  items: z
    .array(z.object({ question: z.string().min(1).max(300), answer: inlineText(3000) }))
    .min(1)
    .max(20),
})

export const block = z.discriminatedUnion('type', [
  heading,
  paragraph,
  list,
  quote,
  image,
  table,
  callout,
  productCard,
  productGrid,
  comparisonTable,
  ctaButton,
  prosCons,
  ratingBox,
  faq,
])

export const richContent = z.array(block).max(400)

export type Block = z.infer<typeof block>
export type RichContent = z.infer<typeof richContent>
