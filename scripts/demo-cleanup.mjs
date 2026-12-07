/**
 * Supprime les déploiements du projet Cloudflare Pages des démos plus anciens que DEMO_TTL_HOURS
 * (4 h par défaut). Les démos n'existent que le temps d'un audit lancé depuis la console de Rillova et
 * de sa consultation. API officielle de Cloudflare uniquement.
 *
 * Variables : CLOUDFLARE_API_TOKEN (Pages : modification), CLOUDFLARE_ACCOUNT_ID, DEMO_TTL_HOURS.
 */
const PROJECT = 'rillova-demo'
const token = process.env.CLOUDFLARE_API_TOKEN
const account = process.env.CLOUDFLARE_ACCOUNT_ID
const ttlHours = Number(process.env.DEMO_TTL_HOURS ?? '4')
if (!token || !account || !(ttlHours > 0)) {
  console.error('CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID et DEMO_TTL_HOURS (> 0) sont requis.')
  process.exit(1)
}
const base = `https://api.cloudflare.com/client/v4/accounts/${account}/pages/projects/${PROJECT}`
const headers = { Authorization: `Bearer ${token}` }

async function call(url, init = {}) {
  const response = await fetch(url, { ...init, headers })
  if (response.status === 404) return null
  const body = await response.json()
  if (!body.success) throw new Error(`Cloudflare : ${JSON.stringify(body.errors)}`)
  return body
}

if ((await call(base)) === null) {
  console.log(`Projet ${PROJECT} absent : rien à supprimer.`)
  process.exit(0)
}
const limit = Date.now() - ttlHours * 3600_000
const old = []
for (let page = 1; page <= 50; page++) {
  const body = await call(`${base}/deployments?per_page=25&page=${page}`)
  const deployments = body?.result ?? []
  for (const deployment of deployments) {
    if (new Date(deployment.created_on).getTime() < limit) old.push(deployment)
  }
  if (deployments.length < 25) break
}
for (const deployment of old) {
  // force : supprime aussi un déploiement encore désigné par une adresse de branche.
  await call(`${base}/deployments/${deployment.id}?force=true`, { method: 'DELETE' })
  console.log(`Supprimé : ${deployment.url} (${deployment.created_on})`)
}
console.log(`${old.length} déploiement(s) de plus de ${ttlHours} h supprimé(s).`)
