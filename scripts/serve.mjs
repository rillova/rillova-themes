/**
 * Serveur statique minimal pour Lighthouse CI : sert un dossier `dist` comme Cloudflare Pages
 * (index.html par dossier, 404.html sinon), au premier plan, sur un port fixe. Usage :
 * node scripts/serve.mjs <dossier> <port>
 */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'

const root = resolve(process.argv[2] ?? 'dist')
const port = Number(process.argv[3] ?? 4517)
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname))
  let file = join(root, path)
  if (!file.startsWith(root)) {
    response.writeHead(403).end()
    return
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  const found = existsSync(file)
  const served = found ? file : join(root, '404.html')
  response.writeHead(found ? 200 : 404, {
    'Content-Type': TYPES[extname(served)] ?? 'application/octet-stream',
  })
  createReadStream(served).pipe(response)
}).listen(port, () => console.log(`Serveur prêt sur http://localhost:${port}`))
