/**
 * Rendu du texte en ligne (contrat : texte brut + **gras**, *italique*, [lien](cible)). Tout est
 * d'abord échappé, puis seules ces marques deviennent du HTML : aucun HTML saisi ne passe jamais.
 */
const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char)
}

function unescapeHtml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

/** Cibles autorisées : https:// ou chemin interne (jamais javascript:, data:, //…). */
const SAFE_LINK = /^(https:\/\/\S+|\/(?![\/\\])[^\s\\]*)$/

/**
 * {@code anchors} : nom de produit (en minuscules) → ancre de sa fiche sur la page. Un nom en gras qui
 * y figure devient un lien vers la fiche (sinon, un gras qui ressemble à un lien sans en être un).
 */
export function renderInline(text: string, anchors?: ReadonlyMap<string, string>): string {
  const escaped = escapeHtml(text)
  return escaped
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, target: string) => {
      // La cible a été échappée : on la compare sous sa forme d'origine.
      const raw = target.replace(/&amp;/g, '&')
      if (!SAFE_LINK.test(raw)) return label
      const external = raw.startsWith('https://')
      return `<a href="${target}"${external ? ' rel="noopener"' : ''}>${label}</a>`
    })
    .replace(/\*\*([^*]+)\*\*/g, (_match, label: string, offset: number, whole: string) => {
      // Déjà dans un lien ([**nom**](cible)) : jamais de lien dans un lien.
      const before = whole.slice(0, offset)
      const inLink = before.lastIndexOf('<a ') > before.lastIndexOf('</a>')
      const target = inLink ? undefined : anchors?.get(unescapeHtml(label).trim().toLowerCase())
      return target
        ? `<a href="#${escapeHtml(target)}"><strong>${label}</strong></a>`
        : `<strong>${label}</strong>`
    })
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
}

/** Texte sans marques (meta, JSON-LD, sommaires). */
export function plainText(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
}

/** Ancre stable d'un intertitre (sommaire). */
export function anchor(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}
