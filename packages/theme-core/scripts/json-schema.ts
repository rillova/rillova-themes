/**
 * Exporte les schémas Zod en JSON Schema (dist/schemas/*.json) : Rillova (Spring) valide les
 * fichiers avec ces schémas avant de les écrire dans le dépôt d'un site. Une seule source de vérité,
 * partagée entre TypeScript et Java (contrat §3).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { CONTRACT_VERSION, author, category, pageSchema, product, siteConfig } from '../src/schemas'

const schemas = { page: pageSchema, product, category, author, 'site-config': siteConfig }

mkdirSync('dist/schemas', { recursive: true })
for (const [name, schema] of Object.entries(schemas)) {
  const json = {
    $id: `https://rillova.com/schemas/v${CONTRACT_VERSION}/${name}.json`,
    ...z.toJSONSchema(schema, { target: 'draft-2020-12', unrepresentable: 'any' }),
  }
  writeFileSync(`dist/schemas/${name}.json`, `${JSON.stringify(json, null, 2)}\n`)
}
console.log(`Schémas du contrat v${CONTRACT_VERSION} exportés : ${Object.keys(schemas).join(', ')}`)
