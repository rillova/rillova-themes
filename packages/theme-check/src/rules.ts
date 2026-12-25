/**
 * Règles d'un thème importé : source unique. Le vérificateur, le guide des bonnes pratiques et le
 * fichier pour l'IA (AGENTS.md) en sont tirés ; un message d'échec cite toujours l'identifiant.
 *
 * Un thème importé est déclaratif, comme les thèmes officiels : manifeste, réglages, une feuille de
 * styles et des polices. Aucun code exécutable : toute la structure HTML, les routes et les scripts
 * viennent de @rillova/theme-core.
 */
export type Severity = 'error' | 'warning'

export type Rule = {
  id: string
  severity: Severity
  title: string
  /** Pourquoi la règle existe. */
  why: string
  /** Comment la respecter. */
  fix: string
}

export const RULES = [
  {
    id: 'structure-required',
    severity: 'error',
    title: 'Fichiers obligatoires présents',
    why: 'Rillova lit le manifeste, les réglages et la feuille de styles pour construire le site.',
    fix: 'À la racine du thème : rillova.theme.json, theme.settings.json et theme.css.',
  },
  {
    id: 'structure-allowed-files',
    severity: 'error',
    title: 'Seulement des données, du CSS et des polices',
    why: "Un thème ne contient aucun code exécutable : rien ne doit pouvoir s'exécuter sur le site ni pendant sa construction.",
    fix: 'Gardez uniquement les fichiers .json, .css, les polices (fonts/*.woff2, *.woff), les captures (screenshots/*.png, .jpg, .webp) et les textes (.md, .txt, LICENSE).',
  },
  {
    id: 'structure-size',
    severity: 'error',
    title: 'Taille raisonnable',
    why: 'Un thème léger se vérifie vite et garde des pages rapides.',
    fix: 'Au plus 200 fichiers et 5 Mo au total ; theme.css au plus 300 Ko ; chaque police au plus 500 Ko.',
  },
  {
    id: 'manifest-schema',
    severity: 'error',
    title: 'Manifeste valide',
    why: 'Le manifeste décrit le thème (identifiant, nom, palettes) selon le contrat de thème.',
    fix: 'rillova.theme.json doit respecter le contrat : id, name, contractVersion 1, presets (id, label, tokens).',
  },
  {
    id: 'manifest-id',
    severity: 'error',
    title: 'Identifiant libre et lisible',
    why: "L'identifiant devient le nom du dossier du thème dans le dépôt du site ; il ne doit pas imiter un thème officiel.",
    fix: '2 à 40 caractères : lettres minuscules, chiffres et tirets ; pas folio, labo, cocon, verdict, sceau ni core.',
  },
  {
    id: 'starter-unchanged',
    severity: 'error',
    title: 'Un vrai thème, pas le squelette',
    why: 'Le squelette n’est qu’un point de départ pour votre IA ou vous : il ne devient pas un thème tel quel.',
    fix: 'Donnez au thème son propre identifiant (pas mon-theme) et sa propre apparence dans theme.css.',
  },
  {
    id: 'manifest-name',
    severity: 'error',
    title: 'Nom affichable',
    why: 'Le nom apparaît dans le choix des thèmes.',
    fix: 'Un nom de 2 à 40 caractères, sans balise.',
  },
  {
    id: 'manifest-layout',
    severity: 'error',
    title: 'Mises en page connues',
    why: 'theme-core propose des en-têtes et des cartes prêts à l’emploi ; un thème choisit parmi eux.',
    fix: 'layout.header : masthead, bar ou classic ; layout.card : stacked, row ou compact (facultatif).',
  },
  {
    id: 'settings-schema',
    severity: 'error',
    title: 'Réglages valides',
    why: "L'écran de personnalisation de Rillova est généré depuis theme.settings.json.",
    fix: 'Chaque réglage : id, type (color, range ou select), jeton CSS et valeur par défaut ; identifiants uniques.',
  },
  {
    id: 'tokens-namespace',
    severity: 'error',
    title: 'Jetons CSS du contrat',
    why: 'Les réglages pilotent les jetons communs --rl-* ou les jetons propres au thème --<id>-*.',
    fix: 'Nommez chaque jeton --rl-… (jetons communs) ou --<id du thème>-….',
  },
  {
    id: 'contrast',
    severity: 'error',
    title: 'Contrastes suffisants dans chaque palette',
    why: 'Un texte peu contrasté est illisible pour une partie des visiteurs (WCAG AA : 4,5:1).',
    fix: 'Ajustez les couleurs de la palette signalée jusqu’au rapport demandé.',
  },
  {
    id: 'css-syntax',
    severity: 'error',
    title: 'CSS lisible',
    why: 'Une feuille de styles mal formée casse l’affichage du site.',
    fix: 'Corrigez l’erreur de syntaxe signalée (accolade, point-virgule, guillemet…).',
  },
  {
    id: 'css-import',
    severity: 'error',
    title: 'Imports de polices autorisés seulement',
    why: 'Le site ne charge rien depuis un autre domaine (CSP stricte, vie privée, vitesse).',
    fix: '@import seulement pour une police Fontsource (@fontsource/… ou @fontsource-variable/…) ou un fichier ./fonts/….css du thème.',
  },
  {
    id: 'css-url',
    severity: 'error',
    title: 'Aucune ressource externe',
    why: 'Toute ressource vient du site lui-même : une adresse externe serait bloquée par la CSP et pisterait les visiteurs.',
    fix: 'url() seulement vers ./fonts/… (polices du thème) ou une petite image data:image/svg+xml (4 Ko au plus).',
  },
  {
    id: 'css-dangerous',
    severity: 'error',
    title: 'Aucune construction CSS dangereuse',
    why: 'Certaines constructions anciennes exécutent du code ou chargent des composants.',
    fix: 'Retirez expression(), behavior, -moz-binding et toute mention javascript:.',
  },
  {
    id: 'css-logical',
    severity: 'warning',
    title: 'Propriétés logiques (langues de droite à gauche)',
    why: 'Les sites existent en arabe ou en hébreu : left/right ne s’inversent pas, inline-start/end si.',
    fix: 'Préférez margin-inline-start, padding-inline-end, inset-inline-start, text-align: start…',
  },
  {
    id: 'build',
    severity: 'error',
    title: 'Le site se construit',
    why: 'Rillova construit chaque site avec le thème : une erreur bloque la mise en ligne.',
    fix: 'Corrigez l’erreur de construction indiquée (souvent une police Fontsource introuvable ou un fichier de police absent).',
  },
  {
    id: 'pages-rendered',
    severity: 'error',
    title: 'Toutes les pages sont rendues',
    why: 'Chaque modèle de site doit produire ses pages (accueil, catégories, fiches, comparatifs, guides, pages légales).',
    fix: 'Le thème ne doit masquer aucun contenu : vérifiez qu’aucune règle CSS ne cache les sections principales (display: none).',
  },
  {
    id: 'csp-violation',
    severity: 'error',
    title: 'Aucune ressource bloquée par la CSP',
    why: 'Le site applique une politique de sécurité stricte : ce qu’elle bloque ne s’affiche pas chez les visiteurs.',
    fix: 'Retirez la ressource signalée ou servez-la depuis le thème (polices dans fonts/).',
  },
  {
    id: 'a11y-axe',
    severity: 'error',
    title: 'Accessibilité (WCAG A et AA)',
    why: 'Chaque visiteur, y compris avec un lecteur d’écran ou une vue réduite, doit pouvoir lire et utiliser le site.',
    fix: 'Corrigez le défaut signalé (contraste, élément masqué, focus invisible…) dans theme.css ou les couleurs de la palette.',
  },
  {
    id: 'mobile-overflow',
    severity: 'error',
    title: 'Aucun débordement sur mobile',
    why: 'Une page plus large que l’écran oblige à faire défiler de côté : le contenu devient difficile à lire.',
    fix: 'Utilisez des largeurs fluides (max-inline-size: 100 %, minmax(0, 1fr)) et laissez les longs mots se couper (overflow-wrap: anywhere).',
  },
] as const satisfies readonly Rule[]

export type RuleId = (typeof RULES)[number]['id']

export function rule(id: RuleId): Rule {
  const found = RULES.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`Règle inconnue : ${id}`)
  return found
}
