import type { APIRoute } from 'astro'
import { site } from '../lib/context'
import { absolute } from '../lib/jsonld'
import { escapeHtml } from '../lib/inline'

/**
 * Sitemap : pages indexables seulement (jamais de noindex), date de dernière modification, variantes
 * de langue (hreflang + x-default) réciproques.
 */
export const GET: APIRoute = () => {
  const data = site()
  const indexable = data.pages.filter((p) => !p.page.noindex)
  const urls = indexable.map((routed) => {
    const versions = (data.translations.get(routed.page.translationKey) ?? []).filter(
      (p) => !p.page.noindex,
    )
    const links =
      versions.length > 1
        ? versions
            .map(
              (v) =>
                `    <xhtml:link rel="alternate" hreflang="${v.page.locale}" href="${escapeHtml(absolute(data, v.path))}"/>`,
            )
            .join('\n') + '\n'
        : ''
    return `  <url>\n    <loc>${escapeHtml(absolute(data, routed.path))}</loc>\n    <lastmod>${routed.page.updatedAt}</lastmod>\n${links}  </url>`
  })
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
}
