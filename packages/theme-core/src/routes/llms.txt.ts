import type { APIRoute } from 'astro'
import { site } from '../lib/context'
import { absolute } from '../lib/jsonld'

/** llms.txt : présentation du site et liste de ses pages, pour les moteurs IA (GEO). */
export const GET: APIRoute = () => {
  const data = site()
  const pages = data.pages
    .filter((p) => !p.page.noindex && p.page.type !== 'legal')
    .map((p) => `- [${p.page.title}](${absolute(data, p.path)}): ${p.page.metaDescription}`)
  const body = `# ${data.config.name}\n\n> Site édité par ${data.config.legal.publisher}. Prix mis à jour le ${data.config.pricesUpdatedAt}.\n\n## Pages\n\n${pages.join('\n')}\n`
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
