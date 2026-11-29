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

/** Montant décimal d'un prix en unités mineures, selon la devise (JPY : 0 décimale, EUR : 2). */
export function minorToAmount(minor: number, currency: string): number {
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  return minor / 10 ** digits
}

export function formatPrice(minor: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(
    minorToAmount(minor, currency),
  )
}

export function formatDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(date),
  )
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)
}
