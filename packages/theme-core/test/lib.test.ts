import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_AGE_MS, readChoice, undecided } from '../src/lib/consent'
import { remoteImageOrigins, securityHeaders } from '../src/lib/headers'
import { mergeRedirects, redirectRules } from '../src/lib/redirects'
import { renderInline } from '../src/lib/inline'
import { serializeJsonLd } from '../src/lib/jsonld'
import { flag, formatPrice, formatQuantity, localeName, readableQuantity } from '../src/lib/locale'
import { SiteDataError, loadSite } from '../src/lib/site'
import { frenchSpacing, typeset } from '../src/lib/typography'
import { illustration, illustrations } from '../src/lib/teaser'

import { MODELS, assembleFixtures } from '../../../scripts/fixtures.mjs'

const FIXTURES: string = assembleFixtures('budget')

/** Copie des données de démo, modifiable sans toucher aux originaux. */
function copyFixtures(): string {
  return assembleFixtures('budget', mkdtempSync(join(tmpdir(), 'rillova-site-')))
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
    // « /\hôte » : les navigateurs le lisent comme « //hôte » (lien externe déguisé).
    expect(renderInline('[e](/\\evil.example)')).not.toContain('href')
    expect(renderInline('[f](/a\\b)')).not.toContain('href')
  })
  it('lie un nom de produit en gras à sa fiche sur la page, et lui seul', () => {
    const anchors = new Map([
      ['mucar 632', 'mucar-632'],
      ['topdon one 10,1"', 'topdon-one-10-1'],
    ])
    expect(renderInline('la **Mucar 632** et **rien**', anchors)).toBe(
      'la <a href="#mucar-632"><strong>Mucar 632</strong></a> et <strong>rien</strong>',
    )
    expect(renderInline('la **Topdon One 10,1"**', anchors)).toBe(
      'la <a href="#topdon-one-10-1"><strong>Topdon One 10,1&quot;</strong></a>',
    )
    // Déjà dans un lien : pas de lien imbriqué.
    expect(renderInline('[**Mucar 632**](/guides/mucar)', anchors)).toBe(
      '<a href="/guides/mucar"><strong>Mucar 632</strong></a>',
    )
    expect(renderInline('**Mucar 632**')).toBe('<strong>Mucar 632</strong>')
  })
})

describe('chargement du site', () => {
  it('calcule les adresses des pages', () => {
    const site = loadSite(FIXTURES)
    expect(site.pages.map((p) => p.path).sort()).toEqual([
      '/',
      '/categorie-exemple/',
      '/categorie-exemple/produit-alpha/',
      '/categorie-exemple/produit-beta/',
      '/comparatif/produit-beta-vs-produit-gamma/',
      '/guides/comment-bien-choisir/',
      '/meilleur/meilleurs-produits/',
      '/meilleur/selection-moins-150-euros/',
      '/meilleur/selection-moins-200-euros/',
      '/mentions-legales/',
    ])
  })
  it.each([...MODELS])('le site de démo %s se charge sans erreur', (model) => {
    expect(loadSite(assembleFixtures(model)).config.model).toBe(model)
  })
  it('refuse un produit au-dessus du plafond d’une page budget', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'products/produit-beta.json'), (p) => (p.offers.FR[0].priceMinor = 24900))
    expect(() => loadSite(dir)).toThrow(/dépasse le plafond/)
  })
  it('refuse une référence vers un produit inconnu et liste tous les problèmes', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'pages/fr-FR/selection-moins-200.json'), (p) => {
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

describe('illustrations des cartes', () => {
  it('varie les photos d’une liste quand deux pages ont le même produit n° 1', () => {
    const site = loadSite(FIXTURES)
    const pages = site.pages.map((p) => p.page).filter((p) => illustration(site, p, 'FR'))
    // Deux fois la même page : même n° 1, la seconde carte prend un autre produit de la page.
    const page = pages.find((p) => 'items' in p && p.items.length > 1)!
    const [first, second] = illustrations(site, [page, page], 'FR')
    expect(first?.reference).toBe(illustration(site, page, 'FR')?.reference)
    expect(second?.reference).not.toBe(first?.reference)
    // Une page à un seul produit garde sa photo, même déjà affichée.
    const single = pages.find((p) => p.type === 'product')!
    const [a, b] = illustrations(site, [single, single], 'FR')
    expect(b?.reference).toBe(a?.reference)
  })
})

describe('sécurité de la sortie', () => {
  it('le JSON-LD ne peut pas fermer la balise script', () => {
    expect(serializeJsonLd({ name: '</script><script>alert(1)</script>' })).not.toContain('</')
  })
  it('la CSP n’autorise que les origines utilisées', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'products/produit-alpha.json'), (p) => {
      p.images[0] = { ...p.images[0], url: 'https://images.marchand.example/a.jpg', mode: 'remote' }
    })
    const site = loadSite(dir)
    const headers = securityHeaders(site)
    expect(headers).toContain("img-src 'self' data: https://images.marchand.example")
    expect(remoteImageOrigins(site)).toEqual(['https://images.marchand.example'])
    expect(headers).toContain("script-src 'self';")
    expect(headers).not.toContain('unsafe-inline')
    // HSTS limité au domaine du site : jamais imposé aux autres sous-domaines de l'utilisateur.
    expect(headers).toContain('Strict-Transport-Security: max-age=31536000\n')
    expect(headers).not.toContain('includeSubDomains')
  })
})

describe('formats', () => {
  it('met en forme les prix selon la devise', () => {
    expect(formatPrice(14900, 'EUR', 'fr-FR').replace(/\s/g, ' ')).toBe('149 €')
    expect(formatPrice(1500, 'JPY', 'fr-FR').replace(/\s/g, ' ')).toBe('1 500 JPY')
    expect(formatPrice(15000, 'EUR', 'fr-FR').replace(/\s/g, ' ')).toBe('150 €')
    expect(formatPrice(14990, 'EUR', 'fr-FR').replace(/\s/g, ' ')).toBe('149,90 €')
  })
})

describe('consentement (GA4)', () => {
  it('la CSP n’ouvre Google que si GA4 est configuré, sans jamais autoriser de code en ligne', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'site.config.json'), (c) => {
      c.analytics = { ga4: 'G-AB12CD34EF' }
    })
    const headers = securityHeaders(loadSite(dir))
    expect(headers).toContain("script-src 'self' https://*.googletagmanager.com;")
    expect(headers).toContain('https://*.google-analytics.com')
    expect(headers).not.toContain('unsafe-inline')
    expect(securityHeaders(loadSite(FIXTURES))).not.toContain('google')
  })
  it('un choix vaut 6 mois, outil par outil, puis le bandeau revient ; un choix illisible est ignoré', () => {
    const now = Date.parse('2026-12-05T10:00:00Z')
    const saved = (tools: Record<string, boolean>, at: number) =>
      JSON.stringify({ v: 2, tools, at })
    expect(readChoice(saved({ ga4: true, clarity: false }, now - 1000), now)).toEqual({
      v: 2,
      tools: { ga4: true, clarity: false },
      at: now - 1000,
    })
    expect(readChoice(saved({ ga4: false }, now - MAX_AGE_MS + 1), now)?.tools.ga4).toBe(false)
    expect(readChoice(saved({ ga4: true }, now - MAX_AGE_MS - 1), now)).toBeNull()
    expect(readChoice(saved({ ga4: true }, now + 3_600_000), now)).toBeNull()
    expect(readChoice('{"v":3,"tools":{},"at":1}', now)).toBeNull()
    expect(readChoice('pas du json', now)).toBeNull()
    expect(readChoice(null, now)).toBeNull()
    // Choix de la 0.1.3 (GA4 seul) : repris pour GA4, sans redemander.
    expect(readChoice(JSON.stringify({ v: 1, analytics: true, at: now - 1000 }), now)).toEqual({
      v: 2,
      tools: { ga4: true },
      at: now - 1000,
    })
  })
  it('le bandeau revient seulement pour un outil sans choix (ajout de Clarity)', () => {
    const now = Date.parse('2026-12-05T10:00:00Z')
    const ga4Only = readChoice(JSON.stringify({ v: 1, analytics: false, at: now }), now)
    expect(undecided(ga4Only, ['ga4'])).toBe(false)
    expect(undecided(ga4Only, ['ga4', 'clarity'])).toBe(true)
    expect(undecided(null, ['clarity'])).toBe(true)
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
      '<script>alert(1)</script><p style="color:red" onclick="x()">x</p><a>[object Object]</a>',
    )
    expect(findInlineCode(dir).sort()).toEqual(
      [
        'ko.html : <script> en ligne',
        'ko.html : attribut style=""',
        "ko.html : gestionnaire d'événement en ligne",
        'ko.html : valeur mal rendue ([object Object] ou NaN)',
      ].sort(),
    )
  })
})

describe('typographie française', () => {
  it('lie les nombres à leur unité et les signes doubles au mot précédent', () => {
    expect(frenchSpacing('Moins de 150 € ; pourquoi ? Voici : « oui » et 20 h, 38 g.')).toBe(
      'Moins de 150\u00A0€\u202F; pourquoi\u202F? Voici\u00A0: «\u00A0oui\u00A0» et 20\u00A0h, 38\u00A0g.',
    )
  })

  it('ne touche ni aux adresses ni aux mots qui ressemblent à une unité', () => {
    expect(frenchSpacing('Voir https://exemple.fr/a:b et 3 heures')).toBe(
      'Voir https://exemple.fr/a:b et 3 heures',
    )
  })

  it('épargne les champs techniques et les autres langues', () => {
    const page = { id: 'a ;b', title: 'Prix : 10 €', items: [{ product: 'x ?', note: 'Top !' }] }
    expect(typeset(page, 'fr')).toEqual({
      id: 'a ;b',
      title: 'Prix\u00A0: 10\u00A0€',
      items: [{ product: 'x ?', note: 'Top\u202F!' }],
    })
    expect(typeset(page, 'en')).toBe(page)
  })

  it('est appliquée aux pages chargées', () => {
    const site = loadSite(FIXTURES)
    const texts = JSON.stringify(site.pages.map((p) => p.page))
    expect(texts).not.toMatch(/\d (€|h) /)
    expect(texts).not.toMatch(/ [;?!]/)
  })
})

describe('anciennes adresses', () => {
  it('redirige un ancien slug en 301 directement vers l’adresse actuelle', () => {
    const dir = copyFixtures()
    editJson(join(dir, 'pages/fr-FR/meilleurs-produits.json'), (page) => {
      page.previousSlugs = ['montres-trail', 'selection-moins-150-euros']
    })
    const rules = redirectRules(loadSite(dir))
    expect(rules).toContain('/meilleur/montres-trail/ /meilleur/meilleurs-produits/ 301')
    // Ancienne adresse reprise par une autre page : jamais redirigée.
    expect(rules.join('\n')).not.toContain('/meilleur/selection-moins-150-euros/ /')
  })

  it('mène le dossier parent d’une fiche produit à la page de sa catégorie', () => {
    // Page catégorie publiée sous une autre adresse que le dossier de ses fiches (cas réel).
    const dir = copyFixtures()
    editJson(join(dir, 'pages/fr-FR/categorie-exemple.json'), (page) => {
      page.slug = 'toutes-les-categorie-exemple'
    })
    const site = loadSite(dir)
    const rules = redirectRules(site)
    const current = new Set(site.pages.map((p) => p.path))
    let checked = 0
    for (const { page, path } of site.pages) {
      if (page.type !== 'product') continue
      const parent = path.replace(/[^/]+\/$/, '')
      const category = site.products.get(page.product)?.category
      const hub = site.pages.find(
        (p) =>
          p.page.type === 'category' &&
          p.page.category === category &&
          p.page.locale === page.locale,
      )
      if (!hub || parent === '/' || parent === hub.path || current.has(parent)) continue
      expect(rules).toContain(`${parent} ${hub.path} 301`)
      checked++
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('mène un dossier de rubrique sans page à l’accueil de la langue', () => {
    const site = loadSite(FIXTURES)
    const rules = redirectRules(site)
    const current = new Set(site.pages.map((p) => p.path))
    const sections = site.pages
      .filter((p) => p.page.type === 'guide' || p.page.type === 'roundup')
      .map((p) => p.path.replace(/[^/]+\/$/, ''))
      .filter((parent) => parent !== '/' && !current.has(parent))
    expect(sections.length).toBeGreaterThan(0)
    for (const parent of sections) expect(rules.some((r) => r.startsWith(`${parent} `))).toBe(true)
    // Jamais de redirection d'une adresse qui a une page.
    for (const rule of rules) expect(current.has(rule.split(' ')[0] ?? '')).toBe(false)
  })

  it('complète le fichier existant sans redoubler une adresse', () => {
    const merged = mergeRedirects('/ancienne/ / 301\n', ['/ancienne/ /x/ 301', '/autre/ /y/ 301'])
    expect(merged).toBe(
      '/ancienne/ / 301\n\n# Anciennes adresses des pages et dossiers sans page\n/autre/ /y/ 301\n',
    )
    expect(mergeRedirects('', [])).toBe('')
  })
})

describe('unités lisibles', () => {
  it('affiche une valeur dans l’unité la plus lisible de son échelle', () => {
    expect(readableQuantity(0.75, 'kg')).toEqual({ value: 750, unit: 'g' })
    expect(readableQuantity(1500, 'g')).toEqual({ value: 1.5, unit: 'kg' })
    expect(readableQuantity(0.28, 'm')).toEqual({ value: 28, unit: 'cm' })
    expect(readableQuantity(0.5, 'h')).toEqual({ value: 30, unit: 'min' })
    expect(readableQuantity(4500, 'Hz')).toEqual({ value: 4.5, unit: 'kHz' })
  })

  it('ne touche ni une valeur déjà lisible ni une unité inconnue', () => {
    expect(readableQuantity(1.3, 'kg')).toEqual({ value: 1.3, unit: 'kg' })
    expect(readableQuantity(90, 'min')).toEqual({ value: 90, unit: 'min' })
    expect(readableQuantity(1500, 'mm')).toEqual({ value: 1500, unit: 'mm' })
    expect(readableQuantity(0.5, 'pouces')).toEqual({ value: 0.5, unit: 'pouces' })
  })

  it('met en forme la quantité, unité liée au nombre', () => {
    expect(formatQuantity(0.75, 'kg', 'fr-FR')).toBe('750\u00A0g')
    expect(formatQuantity(12, undefined, 'fr-FR')).toBe('12')
  })
})

describe('menu des langues', () => {
  it('donne le drapeau du pays', () => {
    expect(flag('fr-BE')).toBe('🇧🇪')
    expect(flag('en-GB')).toBe('🇬🇧')
    expect(flag('fr')).toBe('')
  })

  it('ajoute le pays seulement quand une langue a plusieurs versions', () => {
    const locales = ['fr-FR', 'en-GB', 'en-US', 'de-DE']
    expect(localeName('en-GB', locales)).toBe('English (United Kingdom)')
    expect(localeName('en-US', locales)).toBe('English (United States)')
    expect(localeName('fr-FR', locales)).toBe('Français')
    expect(localeName('de-DE', locales)).toBe('Deutsch')
  })
})
