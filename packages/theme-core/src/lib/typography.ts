/**
 * Typographie française : espaces insécables là où un retour à la ligne est fautif (« 150 » en fin
 * de ligne et « € » sur la suivante, « ; » ou « : » en début de ligne). Appliquée au chargement des
 * pages et au dictionnaire : les rédacteurs (et l'IA) tapent des espaces ordinaires.
 */
const NBSP = ' '
const NNBSP = ' '
const UNITS = '€|\\$|£|%|h|min|s|ms|km|m|cm|mm|g|kg|mAh|Wh|W|Go|To|Mo|ans?|°C|°'
const UNIT_AFTER_NUMBER = new RegExp(`(\\d) (${UNITS})(?=$|[\\s.,;:!?)\\]*»])`, 'g')

export function frenchSpacing(text: string): string {
  return text
    .replace(/ ([;!?])/g, `${NNBSP}$1`)
    .replace(/ :(?=\s|$)/g, `${NBSP}:`)
    .replace(/« /g, `«${NBSP}`)
    .replace(/ »/g, `${NBSP}»`)
    .replace(UNIT_AFTER_NUMBER, `$1${NBSP}$2`)
}

/** Champs techniques jamais retouchés (identifiants, adresses, références). */
const TECHNICAL = new Set([
  'id',
  'type',
  'locale',
  'slug',
  'url',
  'href',
  'src',
  'image',
  'product',
  'products',
  'category',
  'categories',
  'author',
  'page',
  'pages',
  'translationKey',
  'attribute',
  'key',
])

/** Applique `fix` à toutes les chaînes d'un objet de données, hors champs techniques. */
export function mapText<T>(value: T, fix: (text: string) => string, key?: string): T {
  if (key && TECHNICAL.has(key)) return value
  if (typeof value === 'string') return fix(value) as T
  if (Array.isArray(value)) return value.map((item) => mapText(item, fix)) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapText(v, fix, k)])) as T
  }
  return value
}

/** Typographie selon la langue (seul le français a des règles d'espacement propres). */
export function typeset<T>(value: T, language: string): T {
  return language === 'fr' ? mapText(value, frenchSpacing) : value
}
