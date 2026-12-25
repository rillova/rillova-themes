/** Régénère GUIDE.md et AGENTS.md depuis le registre des règles (mis en forme par Prettier). */
import { writeFileSync } from 'node:fs'
import { documents } from '../src/docs'

// Dans la documentation du vérificateur et dans le squelette de thème (starter/).
const dirs = [new URL('../docs/', import.meta.url), new URL('../../../starter/', import.meta.url)]
for (const [name, content] of Object.entries(await documents())) {
  // IA.md : page publique unique (docs/ seulement) ; le squelette a déjà AGENTS.md et GUIDE.md.
  for (const dir of name === 'IA.md' ? dirs.slice(0, 1) : dirs)
    writeFileSync(new URL(name, dir), content)
}
console.log('GUIDE.md, AGENTS.md et IA.md régénérés (docs/, et starter/ pour les deux premiers)')
