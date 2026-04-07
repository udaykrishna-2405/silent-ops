import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto'

const ALGORITHM = 'aes-256-gcm'

function getKey(): Buffer {
  const keyHex = process.env.ENCRYPTION_KEY
  if (!keyHex) {
    // In demo/dev mode, use a deterministic 32-byte fallback (NEVER use in production)
    return Buffer.from('silentops_dev_key_32bytes_padded!', 'utf8').subarray(0, 32)
  }
  const key = Buffer.from(keyHex, 'hex')
  if (key.length !== 32) {
    throw new Error('ENCRYPTION_KEY must be exactly 32 bytes (64 hex chars)')
  }
  return key
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns: "iv_hex:tag_hex:ciphertext_hex"
 */
export function encrypt(text: string): string {
  const key = getKey()
  const iv = randomBytes(16)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`
}

/**
 * Decrypt a string previously produced by encrypt().
 */
export function decrypt(encryptedText: string): string {
  const parts = encryptedText.split(':')
  if (parts.length !== 3) throw new Error('Invalid encrypted format')
  const [ivHex, tagHex, dataHex] = parts
  const key = getKey()
  const iv = Buffer.from(ivHex, 'hex')
  const tag = Buffer.from(tagHex, 'hex')
  const data = Buffer.from(dataHex, 'hex')
  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)
  return decipher.update(data).toString('utf8') + decipher.final('utf8')
}

/**
 * Generate a new API key.
 * Format: so_live_<32random hex bytes>
 * Returns the full key (shown once to user), its SHA-256 hash, and display prefix.
 */
export function generateApiKey(): { key: string; hash: string; prefix: string } {
  const randomHex = randomBytes(32).toString('hex')
  const key = `so_live_${randomHex}`
  const hash = createHash('sha256').update(key).digest('hex')
  const prefix = key.substring(0, 16) // "so_live_XXXXXXXX"
  return { key, hash, prefix }
}

/**
 * Validate an incoming API key — returns its SHA-256 hash for DB lookup.
 */
export function hashApiKey(key: string): string | null {
  if (!key.startsWith('so_live_') && !key.startsWith('so_test_')) return null
  return createHash('sha256').update(key).digest('hex')
}

/**
 * Generate a cryptographically random hex token of given byte length.
 */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex')
}

/**
 * Generate a short alphanumeric code (for org invite codes, etc.)
 */
export function generateShortCode(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // No confusable chars
  const bytes = randomBytes(length)
  return Array.from(bytes).map(b => chars[b % chars.length]).join('')
}
