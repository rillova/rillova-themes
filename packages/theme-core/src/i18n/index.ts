import { de } from './de'
import { en } from './en'
import { es } from './es'
import { type Dictionary, fr as frRaw } from './fr'
import { it } from './it'
import { nl } from './nl'
import { typeset } from '../lib/typography'

const fr = typeset(frRaw, 'fr')

const DICTIONARIES: Record<string, Dictionary> = { fr, en, de, it, es, nl }

/** Dictionnaire d'une langue ; repli sur le français (langue principale de Rillova). */
export function dictionary(language: string): Dictionary {
  return DICTIONARIES[language] ?? fr
}

/** Remplace les {variables} d'un texte du dictionnaire. */
export function format(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))
}

export type { Dictionary }
