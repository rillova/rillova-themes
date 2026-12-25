import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { agents, ai, documents, guide } from '../src/docs'
import { RULES } from '../src/rules'

const read = (name: string) => readFileSync(new URL(`../docs/${name}`, import.meta.url), 'utf8')
const readStarter = (name: string) =>
  readFileSync(new URL(`../../../starter/${name}`, import.meta.url), 'utf8')

describe('guide et fichier pour l’IA', () => {
  it('sont à jour avec le registre des règles (npm run docs)', async () => {
    const generated = await documents()
    expect(read('GUIDE.md')).toBe(generated['GUIDE.md'])
    expect(read('AGENTS.md')).toBe(generated['AGENTS.md'])
    expect(read('IA.md')).toBe(generated['IA.md'])
    // Le squelette de thème embarque les mêmes documents.
    expect(readStarter('GUIDE.md')).toBe(generated['GUIDE.md'])
    expect(readStarter('AGENTS.md')).toBe(generated['AGENTS.md'])
  })

  it('citent chaque règle', () => {
    for (const rule of RULES) {
      expect(ai()).toContain(`\`${rule.id}\``)
      expect(guide()).toContain(`\`${rule.id}\``)
      expect(agents()).toContain(`\`${rule.id}\``)
    }
  })
})
