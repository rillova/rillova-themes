import { readableOn } from './lib/contrast'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AstroIntegration } from 'astro'
import { securityHeaders } from './lib/headers'
import { JS_FLAG } from './lib/js-flag'
import { mergeRedirects, redirectRules } from './lib/redirects'
import { readThemeFiles, resolveTokens, tokensCss } from './lib/settings'
import { SiteDataError, loadSite } from './lib/site'

/** Composants qu'un thème peut remplacer ; les autres viennent de theme-core (contrat §6). */
export const OVERRIDABLE = [
  'Layout',
  'Header',
  'Footer',
  'ProductCard',
  'ComparisonTable',
  'OfferButtons',
  'RatingBox',
  'ProsCons',
] as const
export type ComponentName = (typeof OVERRIDABLE)[number]

/** Variantes de présentation communes aux thèmes (classes de la maquette). */
export type Variants = {
  header: 'masthead' | 'bar' | 'classic'
  card: 'stacked' | 'row' | 'compact'
}

export type ThemeOptions = {
  /** Dossier des données du site (site.config.json, products/, pages/…), relatif à la racine. */
  dataDir?: string
  /** Fourni par un thème : ses composants (chemins absolus ou spécificateurs de paquet). */
  components?: Partial<Record<ComponentName, string>>
  /** Feuilles de style du thème, chargées après celles de theme-core. */
  styles?: string[]
  /** Variantes par défaut du thème : en-tête et cartes produit (une seule structure HTML commune). */
  variants?: Partial<Variants>
  /** Réglages (theme.settings.json) et manifeste (rillova.theme.json) du thème. */
  settings?: string
  manifest?: string
}

/**
 * Fichiers de theme-core (composants, routes, styles), toujours lus dans src/ : depuis la source en
 * développement, depuis dist/index.js une fois compilé et publié.
 */
const SRC = new URL(import.meta.url.includes('/dist/') ? '../src/' : './', import.meta.url)
const here = (path: string) => fileURLToPath(new URL(path, SRC))

/** Empreinte courte d'un contenu (versions des fichiers servis). */
const fingerprint = (content: string | Buffer) =>
  createHash('sha256').update(content).digest('hex').slice(0, 10)

/** Scripts du navigateur compilés (dist/client), servis sous /_rl/ ; voir src/client/site.ts. */
const CLIENT = new URL(
  import.meta.url.includes('/dist/') ? './client/' : '../dist/client/',
  import.meta.url,
)

function clientScript(name: string): string {
  try {
    return readFileSync(new URL(name, CLIENT), 'utf8')
  } catch {
    throw new Error(
      `Script ${name} introuvable dans dist/client : lancez « npm run build » dans theme-core.`,
    )
  }
}

/**
 * Intégration Astro de Rillova : une ligne dans astro.config.mjs du site, et tout le reste est
 * fourni (routes par type de page, SEO, JSON-LD, sitemap, robots.txt, llms.txt, en-têtes).
 */
export default function rillovaTheme(options: ThemeOptions = {}): AstroIntegration {
  let dataDir = ''
  return {
    name: '@rillova/theme-core',
    hooks: {
      'astro:config:setup': ({ config, updateConfig, injectRoute, logger }) => {
        dataDir = resolve(fileURLToPath(config.root), options.dataDir ?? '.')
        // Données validées dès le démarrage : une erreur arrête le build avec la liste complète.
        let site
        try {
          site = loadSite(dataDir)
        } catch (error) {
          if (error instanceof SiteDataError) logger.error(error.message)
          throw error
        }

        const components = Object.fromEntries(
          OVERRIDABLE.map((name) => [
            name,
            options.components?.[name] ?? here(`./components/${name}.astro`),
          ]),
        )
        // Réglages du site → fichier CSS généré (pas de style en ligne), contraste vérifié.
        const generated: string[] = []
        // Couleurs de l'icône d'onglet générée : la couleur principale réelle du site (palette puis
        // réglages) et un texte lisible dessus.
        let favicon = { background: '#0f766e', text: '#ffffff' }
        // Variantes : choix du site (réglages « layout.header » et « layout.card »), sinon celles du
        // thème. Une valeur hors liste est ignorée (le build vérifie déjà les réglages).
        const chosen = site.config.theme.settings
        const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
          const value = chosen[key]
          return allowed.includes(value as T) ? (value as T) : fallback
        }
        const variants: Variants = {
          header: pick(
            'layout.header',
            ['masthead', 'bar', 'classic'] as const,
            options.variants?.header ?? 'classic',
          ),
          card: pick(
            'layout.card',
            ['stacked', 'row', 'compact'] as const,
            options.variants?.card ?? 'stacked',
          ),
        }
        if (options.settings && options.manifest) {
          const theme = readThemeFiles(options.settings, options.manifest)
          const { tokens, problems } = resolveTokens(
            theme.settings,
            theme.manifest,
            site.config.theme,
          )
          const primary = tokens['--rl-primary']
          if (primary && /^#[0-9a-f]{6}$/i.test(primary)) {
            favicon = {
              background: primary,
              text: tokens['--rl-on-primary'] ?? readableOn(primary),
            }
          }
          if (problems.length > 0) {
            const error = new SiteDataError(problems.map((p) => `réglages du thème : ${p}`))
            logger.error(error.message)
            throw error
          }
          const dir = new URL('rillova/', config.cacheDir)
          mkdirSync(dir, { recursive: true })
          const file = new URL('settings.css', dir)
          writeFileSync(file, tokensCss(tokens))
          generated.push(fileURLToPath(file))
        }

        // Empreintes de contenu ajoutées aux adresses (?v=) : scripts et images de marque mis en cache
        // un an, une nouvelle version change d'adresse (logo remplacé visible aussitôt).
        const siteScript = clientScript('site.js')
        const publicDir = fileURLToPath(config.publicDir)
        const fileVersion = (src: string | undefined) => {
          if (!src) return ''
          try {
            return fingerprint(readFileSync(resolve(publicDir, `.${src}`)))
          } catch {
            return ''
          }
        }
        const versions = {
          js: fingerprint(JS_FLAG),
          site: fingerprint(siteScript),
          logo: fileVersion(site.config.brand?.logo?.src),
          favicon: fileVersion(site.config.brand?.favicon?.src),
        }

        const virtual: Record<string, string> = {
          'virtual:rillova/options': [
            `export const dataDir = ${JSON.stringify(dataDir)}`,
            `export const variants = ${JSON.stringify(variants)}`,
            `export const favicon = ${JSON.stringify(favicon)}`,
            `export const versions = ${JSON.stringify(versions)}`,
          ].join('\n'),
          'virtual:rillova/client': `export const site = ${JSON.stringify(siteScript)}`,
          'virtual:rillova/components': OVERRIDABLE.map(
            (name) => `export { default as ${name} } from ${JSON.stringify(components[name])}`,
          ).join('\n'),
          'virtual:rillova/styles': [
            here('./styles/base.css'),
            ...(options.styles ?? []),
            ...generated,
          ]
            .map((path) => `import ${JSON.stringify(path)}`)
            .join('\n'),
        }

        updateConfig({
          site: site.config.domain,
          trailingSlash: 'always',
          build: { format: 'directory', inlineStylesheets: 'never' },
          vite: {
            // Scripts et styles toujours en fichiers : la CSP interdit tout ce qui est en ligne.
            build: { assetsInlineLimit: 0 },
            plugins: [
              {
                name: 'rillova-virtual-modules',
                resolveId: (id: string) => (id in virtual ? `\0${id}` : undefined),
                load: (id: string) =>
                  id.startsWith('\0virtual:rillova/') ? virtual[id.slice(1)] : undefined,
              },
            ],
          },
        })

        injectRoute({ pattern: '/[...path]', entrypoint: here('./routes/page.astro') })
        injectRoute({ pattern: '/404', entrypoint: here('./routes/404.astro') })
        injectRoute({ pattern: '/robots.txt', entrypoint: here('./routes/robots.txt.ts') })
        injectRoute({ pattern: '/sitemap.xml', entrypoint: here('./routes/sitemap.xml.ts') })
        injectRoute({ pattern: '/llms.txt', entrypoint: here('./routes/llms.txt.ts') })
        injectRoute({ pattern: '/favicon.svg', entrypoint: here('./routes/favicon.svg.ts') })
        injectRoute({ pattern: '/_rl/js.js', entrypoint: here('./routes/rl-js.ts') })
        injectRoute({ pattern: '/_rl/site.js', entrypoint: here('./routes/rl-site.ts') })
      },
      'astro:build:done': ({ dir, logger }) => {
        const inline = findInlineCode(fileURLToPath(dir))
        if (inline.length > 0) {
          throw new Error(
            `Pages refusées (code en ligne interdit par la CSP, ou valeur mal rendue) :\n- ${inline.join('\n- ')}`,
          )
        }
        const data = loadSite(dataDir)
        writeFileSync(new URL('_headers', dir), securityHeaders(data))
        logger.info('_headers écrit (CSP, HSTS, cache) ; aucun script ni style en ligne')
        // Anciennes adresses (previousSlugs) : 301 vers l'adresse actuelle, ajoutées au _redirects.
        const rules = redirectRules(data)
        if (rules.length > 0) {
          const file = new URL('_redirects', dir)
          let existing = ''
          try {
            existing = readFileSync(file, 'utf8')
          } catch {
            // Pas de redirection préalable.
          }
          writeFileSync(file, mergeRedirects(existing, rules))
          logger.info(`_redirects : ${rules.length} ancienne(s) adresse(s) redirigée(s)`)
        }
      },
    },
  }
}

/**
 * Pages contenant un script ou un style en ligne (hors données JSON-LD) : la CSP du site les
 * bloquerait sans bruit, donc le build échoue plutôt que de publier une page cassée.
 */
export function findInlineCode(distDir: string): string[] {
  const problems: string[] = []
  const files = readdirSync(distDir, { recursive: true, encoding: 'utf8' }).filter((f) =>
    f.endsWith('.html'),
  )
  for (const file of files) {
    const html = readFileSync(resolve(distDir, file), 'utf8')
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      const [, attributes = '', body = ''] = match
      if (!/\bsrc=/.test(attributes) && !/application\/ld\+json/.test(attributes) && body.trim()) {
        problems.push(`${file} : <script> en ligne`)
      }
    }
    if (/<style\b/.test(html)) problems.push(`${file} : <style> en ligne`)
    if (/\sstyle="/.test(html)) problems.push(`${file} : attribut style=""`)
    if (/\son[a-z]+="/.test(html)) problems.push(`${file} : gestionnaire d'événement en ligne`)
    // Valeur non textuelle rendue par erreur (objet, calcul impossible) : jamais publiée.
    if (/\[object Object\]|>\s*NaN\b|\bNaN\s*</.test(html)) {
      problems.push(`${file} : valeur mal rendue ([object Object] ou NaN)`)
    }
  }
  return problems
}
