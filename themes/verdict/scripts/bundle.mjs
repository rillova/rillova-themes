/**
 * Compile le point d'entrée de l'intégration (src/index.ts) en un seul fichier JavaScript : le
 * fichier astro.config.mjs d'un site l'importe directement depuis npm, sans étape TypeScript. Les
 * composants (.astro) et les modules qu'ils importent restent publiés en source : Astro les compile
 * au build du site.
 */
import { build } from 'esbuild'

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  logLevel: 'info',
})
