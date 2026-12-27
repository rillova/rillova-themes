import { format, resolveConfig } from 'prettier'
import { RULES, type Rule } from './rules'

/**
 * Guide des bonnes pratiques (humain) et fichier pour l'IA (AGENTS.md), tirés du registre des règles :
 * le vérificateur, le guide et l'IA disent toujours la même chose. Régénérés par `npm run docs` ; un
 * test échoue s'ils ne sont plus à jour.
 */

const CATEGORIES: { title: string; matches: (id: string) => boolean }[] = [
  {
    title: 'Structure du thème',
    matches: (id) => id.startsWith('structure-') || id === 'starter-unchanged',
  },
  { title: 'Manifeste', matches: (id) => id.startsWith('manifest-') },
  {
    title: 'Réglages et couleurs',
    matches: (id) => ['settings-schema', 'tokens-namespace', 'contrast'].includes(id),
  },
  { title: 'Feuille de styles', matches: (id) => id.startsWith('css-') },
  {
    title: 'Rendu des pages (après construction)',
    matches: (id) =>
      ['build', 'pages-rendered', 'csp-violation', 'a11y-axe', 'mobile-overflow'].includes(id),
  },
]

/** Jetons communs posés par les palettes et les réglages, lus par theme-core. */
const TOKENS: [string, string][] = [
  ['--rl-bg', 'fond des pages'],
  ['--rl-surface', 'fond des cartes et encadrés'],
  ['--rl-text', 'texte principal'],
  ['--rl-text-muted', 'texte secondaire'],
  ['--rl-primary', 'couleur principale (liens, accents)'],
  ['--rl-accent', 'couleur d’accent (badges, repères)'],
  ['--rl-border', 'bordures'],
  ['--rl-cta-bg', 'fond des boutons d’achat'],
  ['--rl-cta-text', 'texte des boutons d’achat'],
  ['--rl-font-heading', 'police des titres'],
  ['--rl-font-body', 'police du texte'],
  ['--rl-radius', 'arrondi des cartes'],
]

function byCategory(): { title: string; rules: Rule[] }[] {
  return CATEGORIES.map((category) => ({
    title: category.title,
    rules: RULES.filter((rule) => category.matches(rule.id)),
  }))
}

export function guide(): string {
  const lines: string[] = [
    '<!-- Généré par `npm run docs` (packages/theme-check) depuis le registre des règles : ne pas modifier à la main. -->',
    '',
    '# Créer un thème Rillova',
    '',
    'Un thème Rillova change l’apparence de vos sites d’affiliation : couleurs, polices, formes, mise en',
    'page des cartes et de l’en-tête. Il est **déclaratif** : un manifeste, des réglages, une feuille de',
    'styles et, si besoin, des polices. Il ne contient **aucun code** : toute la structure des pages, le',
    'référencement, l’accessibilité et les scripts viennent de `@rillova/theme-core`, le socle commun à',
    'tous les thèmes.',
    '',
    'Rillova vérifie chaque thème avant de vous le proposer : il construit des sites de démonstration',
    'avec votre thème et contrôle chaque page. Ce guide liste toutes les règles vérifiées.',
    '',
    '## Les fichiers',
    '',
    '```',
    'mon-theme/',
    '├─ rillova.theme.json     manifeste : identifiant, nom, palettes, mise en page',
    '├─ theme.settings.json    réglages proposés dans Rillova (couleurs, arrondis…)',
    '├─ theme.css              feuille de styles',
    '└─ fonts/                 polices du thème (facultatif : .woff2, .woff)',
    '```',
    '',
    'Seuls ces fichiers, des captures (`screenshots/*.png`, `.jpg`, `.webp`) et des textes (`.md`,',
    '`.txt`, `LICENSE`) sont acceptés.',
    '',
    '## Le manifeste (`rillova.theme.json`)',
    '',
    '```json',
    '{',
    '  "id": "mon-theme",',
    '  "name": "Mon thème",',
    '  "contractVersion": 1,',
    '  "layout": { "header": "bar", "card": "stacked" },',
    '  "presets": [',
    '    {',
    '      "id": "classique",',
    '      "label": { "fr": "Classique", "en": "Classic" },',
    '      "tokens": { "--rl-primary": "#2148e0", "--rl-bg": "#ffffff", "--rl-text": "#0b1220" }',
    '    }',
    '  ]',
    '}',
    '```',
    '',
    '- `layout.header` : `masthead`, `bar` ou `classic` ; `layout.card` : `stacked`, `row` ou `compact`.',
    '- Chaque palette (`presets`) fixe des jetons CSS ; la première est celle par défaut.',
    '',
    '## Les réglages (`theme.settings.json`)',
    '',
    'Chaque réglage pilote un jeton CSS et apparaît dans l’écran de personnalisation de Rillova :',
    '',
    '```json',
    '{',
    '  "groups": [',
    '    {',
    '      "id": "colors",',
    '      "label": { "fr": "Couleurs", "en": "Colors" },',
    '      "settings": [',
    '        { "id": "primary", "type": "color", "token": "--rl-primary", "default": "#2148e0", "contrastWith": "--rl-bg", "minContrast": 4.5 },',
    '        { "id": "radius", "type": "range", "token": "--rl-radius", "default": 12, "min": 0, "max": 24, "unit": "px" }',
    '      ]',
    '    }',
    '  ]',
    '}',
    '```',
    '',
    'Types : `color` (couleur `#rrggbb`), `range` (nombre borné avec une unité), `select` (liste de',
    'valeurs CSS).',
    '',
    '## Les jetons CSS',
    '',
    'Votre feuille de styles utilise les jetons communs `--rl-*`, posés par les palettes et les',
    'réglages, et peut définir ses propres jetons `--<id du thème>-*`. Principaux jetons communs :',
    '',
    '| Jeton | Rôle |',
    '|---|---|',
    ...TOKENS.map(([token, role]) => `| \`${token}\` | ${role} |`),
    '',
    '## Les polices',
    '',
    "- Une police [Fontsource](https://fontsource.org) : `@import '@fontsource-variable/inter';` —",
    '  Rillova l’installe avec le site, sans rien charger depuis un autre domaine.',
    "- Ou vos fichiers dans `fonts/`, déclarés par `@font-face` avec `url('./fonts/ma-police.woff2')`.",
    '',
    '## Voir votre thème en local',
    '',
    'Avant tout import, regardez votre thème sur un vrai site, dans votre navigateur. Une fois, avec',
    'Node 22 ou plus, récupérez le dépôt public [rillova-themes](https://github.com/rillova/rillova-themes) :',
    '',
    '```sh',
    'git clone https://github.com/rillova/rillova-themes.git',
    'cd rillova-themes',
    'npm ci',
    '```',
    '',
    'Puis, depuis ce dossier (par exemple dans le terminal intégré de VS Code ou de Cursor) :',
    '',
    '```sh',
    'npm run theme:dev -- chemin/vers/mon-theme',
    '```',
    '',
    'Ouvrez <http://localhost:4321> : le site de démonstration (accueil, catégories, fiches produit,',
    'comparatifs, guides, pages légales, deux langues) avec votre thème. Chaque enregistrement met la',
    'page à jour ; une modification de `rillova.theme.json` ou de `theme.settings.json` relance',
    'l’aperçu. Options : `--model budget|comparator|roundups|reviews|niche` (modèle de site),',
    '`--preset <palette>` et `--port <port>`.',
    '',
    '## La capture de votre thème',
    '',
    'Rillova affiche la capture d’accueil de votre thème sur sa carte (page « Thèmes ») ; sans capture,',
    'une miniature dessinée à ses couleurs. Depuis la même copie du dépôt :',
    '',
    '```sh',
    'npm run theme:screenshots -- chemin/vers/mon-theme',
    '```',
    '',
    'La commande enregistre l’accueil du site de démonstration, dans chaque palette, en',
    '`screenshots/<palette>-accueil.jpg` (1280 × 800). Rillova affiche celle de la première palette :',
    'JPEG, PNG ou WebP, 600 Ko au plus. Relancez-la quand l’apparence change.',
    '',
    '## Vérifier votre thème',
    '',
    'Importez votre thème dans Rillova (page « Thèmes ») : une archive ZIP ou l’adresse d’un dépôt',
    'GitHub. Rillova vérifie toutes les règles et affiche le rapport (règle, fichier, ligne) ; corrigez',
    'puis cliquez sur « Revérifier ».',
    '',
    'Pour vérifier avant l’import, depuis la même copie du dépôt (la première fois,',
    '`npx playwright install chromium` installe le navigateur des contrôles de rendu) :',
    '',
    '```sh',
    'npm run theme:check -- chemin/vers/mon-theme',
    '```',
    '',
    'La commande signale chaque règle non respectée avec la correction à faire (`--static` : seulement',
    'les contrôles sans construction, plus rapides).',
    '',
    '## Les règles',
    '',
    'Une règle **bloquante** empêche d’utiliser le thème tant qu’elle n’est pas corrigée ; un **conseil**',
    'est signalé sans bloquer.',
  ]
  for (const category of byCategory()) {
    lines.push('', `### ${category.title}`)
    for (const rule of category.rules) {
      lines.push(
        '',
        `#### ${rule.title} — \`${rule.id}\``,
        '',
        `${rule.severity === 'error' ? 'Bloquante' : 'Conseil'}. ${rule.why}`,
        '',
        `**Correction** : ${rule.fix}`,
      )
    }
  }
  lines.push('')
  return lines.join('\n')
}

export function agents(): string {
  const blocking = RULES.filter((rule) => rule.severity === 'error')
  const advice = RULES.filter((rule) => rule.severity === 'warning')
  return [
    '<!-- Généré par `npm run docs` (packages/theme-check) depuis le registre des règles : ne pas modifier à la main. -->',
    '',
    '# Thème Rillova : consignes pour l’IA',
    '',
    'Tu modifies un thème Rillova : un manifeste (`rillova.theme.json`), des réglages',
    '(`theme.settings.json`), une feuille de styles (`theme.css`) et des polices (`fonts/`). Le détail',
    'du format est dans GUIDE.md.',
    '',
    '## Interdits',
    '',
    '- Aucun code : pas de JavaScript, TypeScript, composant Astro ou HTML. Seulement JSON, CSS et polices.',
    '- Aucune ressource externe : pas d’`@import` ni d’`url()` vers un autre domaine (Google Fonts,',
    '  CDN, images distantes). Polices : un paquet Fontsource (`@fontsource/…`) ou `./fonts/…`.',
    '- Pas d’`expression()`, `behavior`, `-moz-binding` ni `javascript:`.',
    '- N’utilise que les jetons `--rl-*` et ceux du thème (`--<id>-*`) ; ne modifie jamais theme-core.',
    '- N’utilise pas les identifiants réservés : folio, labo, cocon, verdict, sceau, core, rillova.',
    '',
    '## À respecter',
    '',
    '- Contraste d’au moins 4,5:1 entre chaque texte et son fond, dans **chaque** palette.',
    '- Aucune page plus large que l’écran à 390 px : largeurs fluides, `minmax(0, 1fr)`,',
    '  `overflow-wrap: anywhere` pour les longs mots.',
    '- Propriétés logiques (langues de droite à gauche) : `margin-inline-start`, `padding-inline-end`,',
    '  `inset-inline-start`, `text-align: start`.',
    '- Ne masque aucune section principale (`display: none` sur le contenu).',
    '',
    '## Méthode',
    '',
    'Depuis une copie du dépôt rillova-themes (`git clone https://github.com/rillova/rillova-themes.git`,',
    'puis `npm ci` une fois, Node 22 ou plus) :',
    '',
    '1. Lance l’aperçu local et laisse-le tourner ; montre l’adresse à l’utilisateur',
    '   (<http://localhost:4321>) : chaque enregistrement met la page à jour.',
    '',
    '   ```sh',
    '   npm run theme:dev -- chemin/vers/le-theme',
    '   ```',
    '',
    '2. Après chaque modification, lance la vérification et corrige jusqu’à ce que tout passe ; sinon,',
    '   l’utilisateur importe le thème dans Rillova, qui affiche le même rapport (première fois :',
    '   `npx playwright install chromium`).',
    '',
    '   ```sh',
    '   npm run theme:check -- chemin/vers/le-theme',
    '   ```',
    '',
    '3. Quand tout passe, prends les captures (livrées avec le thème, dans `screenshots/`) :',
    '',
    '   ```sh',
    '   npm run theme:screenshots -- chemin/vers/le-theme',
    '   ```',
    '',
    `Règles bloquantes : ${blocking.map((rule) => `\`${rule.id}\``).join(', ')}.`,
    `Conseils : ${advice.map((rule) => `\`${rule.id}\``).join(', ')}.`,
    'Chaque message d’échec cite l’identifiant de la règle ; sa correction est dans GUIDE.md.',
    '',
  ].join('\n')
}

/** Fichiers publics du squelette (dépôt public des thèmes, branche principale). */
const STARTER_RAW = 'https://raw.githubusercontent.com/rillova/rillova-themes/main/starter/'
const STARTER_FILES = ['rillova.theme.json', 'theme.settings.json', 'theme.css']

/**
 * Page unique à donner à n'importe quelle IA (solution retenue plutôt qu'un serveur MCP) : les
 * consignes, les fichiers du squelette (adresses directes) et le guide complet, en un seul document.
 */
export function ai(): string {
  const body = (text: string) => text.split('\n').slice(2).join('\n').trim()
  return [
    '<!-- Généré par `npm run docs` (packages/theme-check) depuis le registre des règles : ne pas modifier à la main. -->',
    '',
    '# Créer un thème Rillova : page à donner à votre IA',
    '',
    'Donnez l’adresse de cette page à votre IA (Claude, ChatGPT, Cursor, Copilot…) avec votre demande,',
    'par exemple : « Crée-moi un thème Rillova élégant pour un site de montres, en suivant cette page. »',
    'Elle contient les consignes, le point de départ et toutes les règles vérifiées par Rillova.',
    '',
    '## Point de départ',
    '',
    'Pars de ces fichiers du squelette, puis **change l’identifiant (`mon-theme`), le nom et',
    'l’apparence** : le squelette tel quel est refusé à l’import.',
    '',
    ...STARTER_FILES.map((file) => `- [${file}](${STARTER_RAW}${file})`),
    '',
    'Livre le thème en archive ZIP (ou dans un dépôt GitHub), à importer dans Rillova, page « Thèmes ».',
    '',
    body(agents())
      .replace(/^## /gm, '### ')
      .replace(/^# .*\n/, '## Consignes\n')
      .replaceAll('GUIDE.md', 'le guide complet ci-dessous'),
    '',
    // Titres du guide abaissés d'un niveau sous « Guide complet ».
    body(guide())
      .replace(/^(#{1,5}) /gm, '#$1 ')
      .replace(/^## .*\n/, '## Guide complet\n'),
    '',
  ].join('\n')
}

/** Les documents, mis en forme comme le reste du dépôt (Prettier). */
export async function documents(): Promise<Record<'GUIDE.md' | 'AGENTS.md' | 'IA.md', string>> {
  const path = new URL('../docs/GUIDE.md', import.meta.url).pathname
  const options = { ...(await resolveConfig(path)), parser: 'markdown' }
  return {
    'GUIDE.md': await format(guide(), options),
    'AGENTS.md': await format(agents(), options),
    'IA.md': await format(ai(), options),
  }
}
