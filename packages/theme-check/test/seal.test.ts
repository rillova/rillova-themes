import { constants, createDecipheriv, generateKeyPairSync, privateDecrypt } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { seal } from '../src/seal'

describe('seal', () => {
  it('chiffre le rapport pour la seule clé privée de Rillova', () => {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const spki = publicKey.export({ format: 'der', type: 'spki' }).toString('base64')
    const sealed = JSON.parse(seal(Buffer.from('{"ok":true}'), spki))
    expect(sealed.v).toBe(1)
    expect(sealed.data).not.toContain('ok')
    const aes = privateDecrypt(
      { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
      Buffer.from(sealed.key, 'base64'),
    )
    const data = Buffer.from(sealed.data, 'base64')
    const decipher = createDecipheriv('aes-256-gcm', aes, Buffer.from(sealed.iv, 'base64'))
    decipher.setAuthTag(data.subarray(data.length - 16))
    const plain = Buffer.concat([
      decipher.update(data.subarray(0, data.length - 16)),
      decipher.final(),
    ])
    expect(plain.toString()).toBe('{"ok":true}')
  })

  it('refuse une clé trop faible', () => {
    const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 1024 })
    const spki = publicKey.export({ format: 'der', type: 'spki' }).toString('base64')
    expect(() => seal(Buffer.from('x'), spki)).toThrow('2048')
  })
})
