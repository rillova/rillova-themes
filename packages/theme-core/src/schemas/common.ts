import { z } from 'zod'

/** Version du contrat de données (docs/theme-contract.md de Rillova) : un entier, jamais réutilisé. */
export const CONTRACT_VERSION = 1

/** Code de langue ISO 639-1 (`fr`, `en`). Les textes sont écrits par langue. */
export const language = z.string().regex(/^[a-z]{2}$/, 'code de langue attendu (ex : fr)')

/** Code pays ISO 3166-1 (`FR`, `BE`). Les offres et les prix sont donnés par marché. */
export const market = z.string().regex(/^[A-Z]{2}$/, 'code de marché attendu (ex : FR)')

/** Langue + marché (`fr-FR`, `fr-BE`) : une page est écrite pour une locale. */
export const locale = z.string().regex(/^[a-z]{2}-[A-Z]{2}$/, 'locale attendue (ex : fr-FR)')

/** Minuscules, chiffres et tirets simples : références, slugs, identifiants. */
export const slug = z
  .string()
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'minuscules, chiffres et tirets uniquement')

/** Référence d'un produit du catalogue (nom du fichier products/<reference>.json). */
export const productRef = slug.max(80)

export const httpsUrl = z
  .string()
  .max(2000)
  .regex(/^https:\/\/\S+$/, 'adresse https:// attendue')

/** Chemin d'un fichier du site (`/images/montre.webp`) : jamais de `..` (pas de sortie du dossier). */
export const localPath = z
  .string()
  .max(500)
  .regex(/^\/[\w\-./]+$/, 'chemin local attendu')
  .refine((value) => !value.split('/').includes('..'), 'chemin « .. » interdit')

/** Date du calendrier (AAAA-MM-JJ). */
export const isoDate = z.iso.date()

/** Textes courts traduits : `{ "fr": "Écran", "en": "Screen" }`, au moins une langue. */
export const translations = (max = 300) =>
  z
    .record(language, z.string().min(1).max(max))
    .refine((value) => Object.keys(value).length > 0, 'au moins une langue')

/**
 * Texte en ligne : texte brut avec un sous-ensemble de Markdown (**gras**, *italique*,
 * [lien](/chemin-interne ou https://…)). Jamais de HTML : theme-core échappe tout et ne rend que ces
 * marques (sécurité par construction).
 */
export const inlineText = (max = 2000) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/<[a-z/!]/i.test(value), 'le HTML est interdit')
    .refine(
      (value) =>
        [...value.matchAll(/\]\(([^)\s]*)/g)].every(([, target]) => SAFE_LINK.test(target ?? '')),
      'lien interdit : seulement https:// ou un chemin interne (/…)',
    )

/** Cibles de lien autorisées dans un texte : https:// ou chemin interne (jamais javascript:, data:…). */
const SAFE_LINK = /^(https:\/\/\S+|\/(?!\/)\S*)$/

/** Prix en unités mineures (69900 = 699,00 €) : jamais de nombre à virgule. */
export const priceMinor = z.number().int().nonnegative()

export const currency = z.string().regex(/^[A-Z]{3}$/, 'devise ISO 4217 attendue (ex : EUR)')
