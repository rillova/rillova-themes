/** Temps de lecture (≈ 220 mots par minute) à partir de tous les textes d'une page. */
export function readingMinutes(value: unknown): number {
  let words = 0
  const scan = (node: unknown, key = ''): void => {
    if (typeof node === 'string') {
      if (!['id', 'type', 'locale', 'slug', 'product', 'translationKey', 'author'].includes(key)) {
        words += node.split(/\s+/).filter(Boolean).length
      }
    } else if (Array.isArray(node)) node.forEach((item) => scan(item, key))
    else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) scan(v, k)
    }
  }
  scan(value)
  return Math.max(1, Math.round(words / 220))
}
