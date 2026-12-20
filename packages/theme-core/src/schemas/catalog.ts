import { z } from 'zod'
import {
  currency,
  httpsUrl,
  isoDate,
  language,
  localPath,
  market,
  priceMinor,
  productRef,
  slug,
  translations,
} from './common'

/** Caractéristique typée (valeur et unité), source des tableaux comparatifs. */
const attribute = z.discriminatedUnion('type', [
  z.object({
    key: slug.max(80),
    type: z.literal('number'),
    value: z.number(),
    unit: z.string().max(20).optional(),
    /** Sens du classement dans un comparatif ; absent = pas de « meilleure valeur ». */
    higherIsBetter: z.boolean().optional(),
    label: translations(80),
    group: translations(60).optional(),
  }),
  z.object({
    key: slug.max(80),
    type: z.literal('boolean'),
    value: z.boolean(),
    label: translations(80),
    group: translations(60).optional(),
  }),
  z.object({
    key: slug.max(80),
    type: z.literal('text'),
    value: translations(300),
    label: translations(80),
    group: translations(60).optional(),
  }),
])

const productImage = z.object({
  url: z.union([httpsUrl, localPath]),
  /** remote : servie par le marchand (jamais téléchargée) ; copy : copiée dans le dépôt, optimisée. */
  mode: z.enum(['remote', 'copy']),
  width: z.number().int().min(1).max(10000),
  height: z.number().int().min(1).max(10000),
  alt: translations(250),
})

const productLocalization = z.object({
  name: z.string().min(1).max(200),
  slug,
  description: z.string().max(5000).optional(),
  highlights: z.array(z.string().min(1).max(300)).max(10),
  pros: z.array(z.string().min(1).max(300)).max(10),
  cons: z.array(z.string().min(1).max(300)).max(10),
})

const offer = z.object({
  merchant: z.string().min(1).max(100),
  /** Identifiant du programme d'affiliation (règles : copie d'images, notes du marchand…). */
  program: slug.max(80),
  url: httpsUrl,
  priceMinor: priceMinor.optional(),
  currency,
  availability: z.enum(['IN_STOCK', 'OUT_OF_STOCK', 'PREORDER', 'UNKNOWN']),
  priceCheckedAt: isoDate.optional(),
  /** Référence Amazon : le prix vient alors de la Creators API quand il a été récupéré. */
  asin: z
    .string()
    .regex(/^[A-Z0-9]{10}$/)
    .optional(),
})

/** products/<reference>.json : copie figée du catalogue au moment de la génération. */
export const product = z.object({
  reference: productRef,
  brand: z.string().min(1).max(100),
  model: z.string().min(1).max(150),
  gtin: z
    .string()
    .regex(/^(\d{8}|\d{12,14})$/)
    .optional(),
  mpn: z.string().max(70).optional(),
  category: slug.optional(),
  images: z.array(productImage).max(20),
  attributes: z.array(attribute).max(200),
  localizations: z
    .record(language, productLocalization)
    .refine((value) => Object.keys(value).length > 0, 'au moins une langue'),
  offers: z.record(market, z.array(offer).max(20)),
  /** Avis éditorial de l'utilisateur, seulement s'il l'a saisi (jamais inventé). */
  rating: z
    .object({
      overall: z.number().min(0).max(10).optional(),
      criteria: z
        .array(z.object({ name: translations(60), score: z.number().min(0).max(10) }))
        .max(20),
    })
    .optional(),
})

/** Programme d'affiliation : règles appliquées par theme-core (saisies par l'utilisateur). */
export const program = z.object({
  id: slug.max(80),
  name: z.string().min(1).max(100),
  allowsImageCopy: z.boolean(),
  allowsMerchantRatings: z.boolean(),
  disclosure: translations(500).optional(),
})

/** categories/<id>.json */
export const category = z.object({
  id: slug,
  parent: slug.optional(),
  products: z.array(productRef).max(1000),
  localizations: z
    .record(
      language,
      z.object({
        name: z.string().min(1).max(100),
        slug,
        description: z.string().max(2000).optional(),
      }),
    )
    .refine((value) => Object.keys(value).length > 0, 'au moins une langue'),
})

/** authors/<id>.json : signal de confiance (bloc auteur, JSON-LD Person). */
export const author = z.object({
  id: slug,
  name: z.string().min(1).max(100),
  image: z.union([httpsUrl, localPath]).optional(),
  localizations: z.record(
    language,
    z.object({ role: z.string().max(100).optional(), bio: z.string().max(1000).optional() }),
  ),
  links: z.array(httpsUrl).max(10),
})

export type Product = z.infer<typeof product>
export type Program = z.infer<typeof program>
export type Category = z.infer<typeof category>
export type Author = z.infer<typeof author>
