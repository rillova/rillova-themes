import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { securityHeaders } from '../src/lib/headers'
import { renderInline } from '../src/lib/inline'
import { serializeJsonLd } from '../src/lib/jsonld'
import { formatPrice } from '../src/lib/locale'
import { SiteDataError, loadSite } from '../src/lib/site'

const FIXTURES = join(import.meta.dirname, '../../../fixtures')

/** Copie des données de démo, modifiable sans toucher aux originaux. */
function copyFixtures(): string {
  const dir = mkdtempSync(join(tmpdir(), 'rillova-site-'))
  cpSync(FIXTURES, dir, { recursive: true })
  return dir
}
const editJson = (file: string, edit: (data: any) => void) => {
  const data = JSON.parse(readFileSync(file, 'utf8'))
  edit(data)
  writeFileSync(file, JSON.stringify(data))
}

describe('rendu du texte en ligne', () => {
  it('échappe tout le HTML et ne garde que les marques autorisées', () => {
    expect(renderInline('<img src=x onerror=alert(1)> **gras** *ital*')).toBe(
      '&lt;img src=x onerror=alert(1)&gt; <strong>gras</strong> <em>ital</em>',
    )
  })
  it('ne crée de lien que vers https:// ou un chemin interne', () => {
    expect(renderInline('[a](https://ex.fr/?a=1&b=2)')).toBe(
      '<a href="https://ex.fr/?a=1&amp;b=2" rel="noopener">a</a>',
    )
    expect(renderInline('[b](/guides/choisir)')).toBe('<a href="/guides/choisir">b</a>')
    expect(renderInline('[c](javascript:alert(1))')).not.toContain('href')
    expect(renderInline('[d](//evil.example)')).not.toContain('href')
  })
})

describe('chargement du site', () => {
  it('calcule les adresses des pages', () => {
    const site = loadSite(FIXTURES)
    expect(site.pages.map((p) => p.path).sort()).toEqual([
      '/',
      '/comparatif/velox-pace-3-vs-nordik-ignite-2/',
      '/guides/comment-choisir-sa-montre-de-running/',
      '/meilleur/montres-running-moins-200-euros/',
      '/mentions-legales/',
      '/montres-running/',
      '/montres-running/altura-run-55/',
    ])
  })
  it('refuse un produit au-dessus du plafond d’une page budget', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'products/velox-pace-3.json'), (p) => (p.offers.FR[0].priceMinor = 24900))
    expect(() => loadSite(dir)).toThrow(/dépasse le plafond/)
  })
  it('refuse une référence vers un produit inconnu et liste tous les problèmes', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'pages/fr-FR/montres-moins-200.json'), (p) => {
      p.items[0].product = 'inconnu'
      p.author = 'personne'
    })
    try {
      loadSite(dir)
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(SiteDataError)
      expect((error as SiteDataError).problems.join('\n')).toMatch(/produit inconnu « inconnu »/)
      expect((error as SiteDataError).problems.join('\n')).toMatch(/auteur inconnu/)
    }
  })
  it('refuse deux pages à la même adresse', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'pages/fr-FR/mentions-legales.json'), (p) => (p.slug = ''))
    expect(() => loadSite(dir)).toThrow(/déjà utilisée/)
  })
})

describe('sécurité de la sortie', () => {
  it('le JSON-LD ne peut pas fermer la balise script', () => {
    expect(serializeJsonLd({ name: '</script><script>alert(1)</script>' })).not.toContain('</')
  })
  it('la CSP n’autorise que les origines utilisées', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'products/altura-run-55.json'), (p) => {
      p.images[0] = { ...p.images[0], url: 'https://images.marchand.example/a.jpg', mode: 'remote' }
    })
    const headers = securityHeaders(loadSite(dir))
    expect(headers).toContain("img-src 'self' data: https://images.marchand.example")
    expect(headers).toContain("script-src 'self';")
    expect(headers).not.toContain('unsafe-inline')
  })
})

describe('formats', () => {
  it('met en forme les prix selon la devise', () => {
    expect(formatPrice(14900, 'EUR', 'fr-FR').replace(/\s/g, ' ')).toBe('149,00 €')
    expect(formatPrice(1500, 'JPY', 'fr-FR').replace(/\s/g, ' ')).toBe('1 500 JPY')
  })
})

describe('garde-fou CSP du build', () => {
  it('signale tout script, style ou gestionnaire en ligne, jamais le JSON-LD ni un script externe', async () => {
    const { findInlineCode } = await import('../src/index')
    const dir = mkdtempSync(join(tmpdir(), 'rillova-dist-'))
    writeFileSync(
      join(dir, 'ok.html'),
      '<script type="application/ld+json">{"a":1}</script><script type="module" src="/a.js"></script>',
    )
    writeFileSync(
      join(dir, 'ko.html'),
      '<script>alert(1)</script><p style="color:red" onclick="x()">x</p>',
    )
    expect(findInlineCode(dir).sort()).toEqual(
      [
        'ko.html : <script> en ligne',
        'ko.html : attribut style=""',
        "ko.html : gestionnaire d'événement en ligne",
      ].sort(),
    )
  })
})
