import type { APIRoute } from 'astro'
import { dictionary, format } from '../i18n'
import { site } from '../lib/context'
import { absolute } from '../lib/jsonld'

/**
 * llms.txt (GEO) : court et sélectionné, une section par langue, dans la langue de la section : accueil,
 * catégories, sélections et guides. Les fiches de test restent dans le sitemap.
 */
export const GET: APIRoute = () => {
  const data = site()
  const locales = [data.config.locales.default, ...data.config.locales.others]
  const sections = locales.flatMap((locale) => {
    const t = dictionary(locale.split('-')[0] ?? '')
    const pages = data.pages.filter((p) => p.page.locale === locale && !p.page.noindex)
    if (pages.length === 0) return []
    const line = (p: (typeof pages)[number]) =>
      `- [${p.page.title}](${absolute(data, p.path)}): ${p.page.metaDescription}`
    const group = (title: string, types: string[]) => {
      const lines = pages.filter((p) => types.includes(p.page.type)).map(line)
      return lines.length > 0 ? [`### ${title}`, '', ...lines, ''] : []
    }
    const home = pages.find((p) => p.page.type === 'home')
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(
      new Date(`${data.config.pricesUpdatedAt}T00:00:00Z`),
    )
    return [
      `## ${home?.page.title ?? data.config.name} (${locale})`,
      '',
      `> ${format(t.llmsIntro, { publisher: data.config.legal.publisher, date })}`,
      '',
      ...(home ? [line(home), ''] : []),
      ...group(t.llmsCategories, ['category']),
      ...group(t.llmsSelections, ['roundup', 'budget', 'comparison']),
      ...group(t.llmsGuides, ['guide']),
    ]
  })
  return new Response(`# ${data.config.name}\n\n${sections.join('\n')}`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
