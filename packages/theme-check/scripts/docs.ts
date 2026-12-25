/** Régénère GUIDE.md et AGENTS.md depuis le registre des règles (mis en forme par Prettier). */
import { writeFileSync } from 'node:fs'
import { documents } from '../src/docs'

// Dans la documentation du vérificateur et dans le squelette de thème (starter/).
const dirs = [new URL('../docs/', import.meta.url), new URL('../../../starter/', import.meta.url)]
for (const [name, content] of Object.entries(await documents())) {
  for (const dir of dirs) writeFileSync(new URL(name, dir), content)
}
console.log('GUIDE.md et AGENTS.md régénérés (docs/ et starter/)')
