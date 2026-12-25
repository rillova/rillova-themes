/** Régénère docs/GUIDE.md et docs/AGENTS.md depuis le registre des règles (mis en forme par Prettier). */
import { writeFileSync } from 'node:fs'
import { documents } from '../src/docs'

const dir = new URL('../docs/', import.meta.url)
for (const [name, content] of Object.entries(await documents())) {
  writeFileSync(new URL(name, dir), content)
}
console.log('docs/GUIDE.md et docs/AGENTS.md régénérés')
