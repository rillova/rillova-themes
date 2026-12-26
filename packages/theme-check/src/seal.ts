import { constants, createCipheriv, createPublicKey, publicEncrypt, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/**
 * Rapport chiffré pour Rillova : le workflow de vérification tourne dans un dépôt public, dont les
 * artefacts sont lisibles par tout compte GitHub. Rillova fournit pour chaque vérification une clé
 * publique RSA éphémère (SPKI DER en base64) ; le rapport est chiffré en AES-256-GCM avec une clé
 * aléatoire, elle-même chiffrée en RSA-OAEP SHA-256. Seul Rillova, qui garde la clé privée, le lit
 * (backend : ReportSeal.java). Format : {"v":1,"key":"…","iv":"…","data":"…"} (base64, data =
 * chiffré suivi du tag).
 */
export function seal(report: Buffer, publicKey: string): string {
  const der = Buffer.from(publicKey, 'base64')
  const key = createPublicKey({ key: der, format: 'der', type: 'spki' })
  if (key.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) {
    throw new Error('Clé publique RSA de 2048 bits au moins attendue.')
  }
  const aes = randomBytes(32)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', aes, iv)
  const data = Buffer.concat([cipher.update(report), cipher.final(), cipher.getAuthTag()])
  const wrapped = publicEncrypt(
    { key, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    aes,
  )
  return JSON.stringify({
    v: 1,
    key: wrapped.toString('base64'),
    iv: iv.toString('base64'),
    data: data.toString('base64'),
  })
}

// Workflow : tsx src/seal.ts <rapport.json> (clé publique dans REPORT_KEY) > rapport chiffré.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file] = process.argv.slice(2)
  if (!file || !process.env.REPORT_KEY) {
    console.error('Usage : REPORT_KEY=<clé publique> tsx src/seal.ts <rapport.json>')
    process.exit(2)
  }
  process.stdout.write(seal(readFileSync(file), process.env.REPORT_KEY))
}
