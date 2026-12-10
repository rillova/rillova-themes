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

/** Quantité avec son unité, jamais coupée en fin de ligne (« 20 h », « 38 g »). */
export function formatQuantity(value: number, unit: string | undefined, locale: string): string {
  return `${formatNumber(value, locale)}${unit ? `\u00A0${unit}` : ''}`
}

/** Montant décimal d'un prix en unités mineures, selon la devise (JPY : 0 décimale, EUR : 2). */
export function minorToAmount(minor: number, currency: string): number {
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  return minor / 10 ** digits
}

/** Prix mis en forme ; `round` : sans décimales pour un montant rond (« 150 € », plafonds). */
export function formatPrice(
  minor: number,
  currency: string,
  locale: string,
  round = false,
): string {
  const amount = minorToAmount(minor, currency)
  const whole = round && Number.isInteger(amount)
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
