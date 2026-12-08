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

/** Cibles autorisées : https:// ou chemin interne (jamais javascript:, data:, //…). */
const SAFE_LINK = /^(https:\/\/\S+|\/(?![\/\\])[^\s\\]*)$/

export function renderInline(text: string): string {
  const escaped = escapeHtml(text)
  return escaped
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, target: string) => {
      // La cible a été échappée : on la compare sous sa forme d'origine.
      const raw = target.replace(/&amp;/g, '&')
      if (!SAFE_LINK.test(raw)) return label
      const external = raw.startsWith('https://')
      return `<a href="${target}"${external ? ' rel="noopener"' : ''}>${label}</a>`
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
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
