/** `fr-FR` → langue `fr`, marché `FR`. */
export function splitLocale(locale: string): { language: string; market: string } {
  const [language = 'fr', market = 'FR'] = locale.split('-')
  return { language, market }
}

/** Traduction d'un texte court, repli sur la langue principale puis sur la première disponible. */
export function pick(
  values: Record<string, string> | undefined,
  language: string,
  fallback: string,
): string {
  if (!values) return ''
  return values[language] ?? values[fallback] ?? Object.values(values)[0] ?? ''
}

/**
 * Échelles d'unités pour l'affichage, de la plus petite à la plus grande, avec leur facteur (en unité
 * de base) : une valeur s'affiche dans l'unité la plus lisible (0,75 kg → « 750 g »).
 */
const SCALES: { unit: string; factor: number }[][] = [
  [
    { unit: 'g', factor: 1 },
    { unit: 'kg', factor: 1000 },
  ],
  [
    { unit: 'mm', factor: 0.001 },
    { unit: 'cm', factor: 0.01 },
    { unit: 'm', factor: 1 },
    { unit: 'km', factor: 1000 },
  ],
  [
    { unit: 'ml', factor: 0.001 },
    { unit: 'l', factor: 1 },
  ],
  [
    { unit: 'Hz', factor: 1 },
    { unit: 'kHz', factor: 1e3 },
    { unit: 'MHz', factor: 1e6 },
    { unit: 'GHz', factor: 1e9 },
  ],
  [
    { unit: 'W', factor: 1 },
    { unit: 'kW', factor: 1000 },
  ],
  [
    { unit: 'min', factor: 60 },
    { unit: 'h', factor: 3600 },
  ],
]

/**
 * Valeur dans l'unité la plus lisible de son échelle : moins de 1 → unité plus petite (0,75 kg →
 * 750 g, 0,5 h → 30 min) ; 1 000 ou plus → unité plus grande quand le pas est de 1 000 (1 500 g →
 * 1,5 kg). Unité inconnue : inchangée. Les comparaisons et filtres gardent la valeur d'origine.
 */
export function readableQuantity(value: number, unit: string): { value: number; unit: string } {
  const scale = SCALES.find((s) => s.some((step) => step.unit.toLowerCase() === unit.toLowerCase()))
  if (!scale || value === 0) return { value, unit }
  const index = scale.findIndex((step) => step.unit.toLowerCase() === unit.toLowerCase())
  const base = value * scale[index]!.factor
  let best = index
  while (best > 0 && Math.abs(base / scale[best]!.factor) < 1) best--
  while (
    best < scale.length - 1 &&
    scale[best + 1]!.factor / scale[best]!.factor === 1000 &&
    Math.abs(base / scale[best + 1]!.factor) >= 1
  )
    best++
  if (best === index) return { value, unit }
  return { value: Number((base / scale[best]!.factor).toPrecision(12)), unit: scale[best]!.unit }
}

/** Quantité avec son unité, jamais coupée en fin de ligne (« 20 h », « 38 g »), unité lisible. */
export function formatQuantity(value: number, unit: string | undefined, locale: string): string {
  if (!unit) return formatNumber(value, locale)
  const shown = readableQuantity(value, unit)
  return `${formatNumber(shown.value, locale)}\u00A0${shown.unit}`
}

/** Montant décimal d'un prix en unités mineures, selon la devise (JPY : 0 décimale, EUR : 2). */
export function minorToAmount(minor: number, currency: string): number {
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  return minor / 10 ** digits
}

/** Prix mis en forme, sans décimales pour un montant rond (« 150 € », « 80,45 € »). */
export function formatPrice(minor: number, currency: string, locale: string): string {
  const amount = minorToAmount(minor, currency)
  // Prix entier sans centimes inutiles (« 199 € », pas « 199,00 € ») ; « 80,45 € » inchangé.
  const whole = Number.isInteger(amount)
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).format(amount)
}

export function formatDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(date),
  )
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)
}

/** Date courte (« 8 déc. ») : prix vérifiés, cartes. */
export function formatShortDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(date))
}

/** Drapeau d'un pays (« fr-BE » → 🇧🇪), en symboles d'indicateur régional ; vide sans pays. */
export function flag(locale: string): string {
  const region = locale.split('-')[1]
  if (!region || !/^[A-Z]{2}$/.test(region)) return ''
  return String.fromCodePoint(...[...region].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
}

/**
 * Nom d'une langue du site dans cette langue (« Deutsch »), avec le pays quand le site a plusieurs
 * versions de la même langue (« English (United Kingdom) », « English (United States) »).
 */
export function localeName(locale: string, siteLocales: readonly string[]): string {
  const [language = locale, region] = locale.split('-')
  const capital = (text: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
  try {
    const name = new Intl.DisplayNames([locale], { type: 'language' }).of(language) ?? locale
    const shared = siteLocales.filter((other) => other.split('-')[0] === language).length > 1
    if (!shared || !region) return capital(name)
    const country = new Intl.DisplayNames([locale], { type: 'region' }).of(region) ?? region
    return `${capital(name)} (${country})`
  } catch {
    return locale
  }
}
