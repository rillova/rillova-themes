import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { author, category, pageSchema, product, siteConfig } from '../src/schemas'

import { MODELS, assembleFixtures } from '../../../scripts/fixtures.mjs'

const FIXTURES = assembleFixtures('budget')
const read = (path: string) => JSON.parse(readFileSync(join(FIXTURES, path), 'utf8'))
const files = (dir: string) => readdirSync(join(FIXTURES, dir)).map((name) => `${dir}/${name}`)

describe('les données de démonstration respectent le contrat', () => {
  it('site.config.json', () => {
    expect(siteConfig.safeParse(read('site.config.json')).error).toBeUndefined()
  })
  it.each(files('products'))('%s', (path) => {
    expect(product.safeParse(read(path)).error).toBeUndefined()
  })
  it.each([...files('categories')])('%s', (path) => {
    expect(category.safeParse(read(path)).error).toBeUndefined()
  })
  it.each(files('authors'))('%s', (path) => {
    expect(author.safeParse(read(path)).error).toBeUndefined()
  })
  it.each(files('pages/fr-FR'))('%s', (path) => {
    expect(pageSchema.safeParse(read(path)).error).toBeUndefined()
  })
  it.each([...MODELS])('site %s : configuration et accueil', (model) => {
    const dir = assembleFixtures(model)
    const json = (path: string) => JSON.parse(readFileSync(join(dir, path), 'utf8'))
    expect(siteConfig.safeParse(json('site.config.json')).error).toBeUndefined()
    expect(pageSchema.safeParse(json('pages/fr-FR/accueil.json')).error).toBeUndefined()
  })
})

describe('le contrat refuse ce qui est dangereux ou incohérent', () => {
  const budget = () => read('pages/fr-FR/selection-moins-200.json')

  it('refuse le HTML dans un texte', () => {
    const page = budget()
    page.verdict = '<script>alert(1)</script>'
    expect(pageSchema.safeParse(page).success).toBe(false)
  })

  it('refuse un lien dangereux dans un texte, accepte https et les liens internes', () => {
    const page = budget()
    for (const target of [
      'javascript:alert(1)',
      'data:text/html,x',
      '//evil.example',
      'http://x.fr',
    ]) {
      page.verdict = `Voir [ici](${target})`
      expect(pageSchema.safeParse(page).success, target).toBe(false)
    }
    for (const target of ['https://exemple.fr/page', '/guides/choisir']) {
      page.verdict = `Voir [ici](${target})`
      expect(pageSchema.safeParse(page).success, target).toBe(true)
    }
  })

  it('refuse un chemin d’image qui sort du dossier', () => {
    const watch = read('products/produit-alpha.json')
    watch.images[0].url = '/demo/../../secret.png'
    expect(product.safeParse(watch).success).toBe(false)
  })

  it('refuse un bloc inconnu', () => {
    const page = budget()
    page.items[0].review = [{ type: 'iframe', src: 'https://example.com' }]
    expect(pageSchema.safeParse(page).success).toBe(false)
  })

  it('refuse deux fois le même produit ou le même rang', () => {
    const page = budget()
    page.items[1].product = page.items[0].product
    expect(pageSchema.safeParse(page).success).toBe(false)
  })

  it('refuse un lien qui n’est pas en https', () => {
    const watch = read('products/produit-alpha.json')
    watch.offers.FR[0].url = 'javascript:alert(1)'
    expect(product.safeParse(watch).success).toBe(false)
  })

  it('refuse un prix à virgule', () => {
    const watch = read('products/produit-alpha.json')
    watch.offers.FR[0].priceMinor = 149.9
    expect(product.safeParse(watch).success).toBe(false)
  })

  it('refuse une meta description trop courte', () => {
    const page = budget()
    page.metaDescription = 'Trop court.'
    expect(pageSchema.safeParse(page).success).toBe(false)
  })
})

describe('logo et icône du site (brand)', () => {
  const base = () => JSON.parse(readFileSync(join(FIXTURES, 'site.config.json'), 'utf8'))
  it('accepte les chemins fixés par Rillova', () => {
    const config = {
      ...base(),
      brand: {
        logo: { src: '/brand/logo.svg', width: 240, height: 60 },
        favicon: { src: '/brand/favicon.png' },
      },
    }
    expect(siteConfig.safeParse(config).error).toBeUndefined()
  })
  it.each([
    'javascript:alert(1)',
    'https://exemple.com/logo.svg',
    '/brand/../secret.svg',
    '/brand/logo.svg?x=1',
    '//exemple.com/logo.png',
  ])('refuse une adresse libre : %s', (src) => {
    const config = { ...base(), brand: { logo: { src, width: 240, height: 60 } } }
    expect(siteConfig.safeParse(config).success).toBe(false)
  })
  it('refuse des dimensions démesurées', () => {
    const config = {
      ...base(),
      brand: { logo: { src: '/brand/logo.png', width: 90000, height: 60 } },
    }
    expect(siteConfig.safeParse(config).success).toBe(false)
  })
})
