// scan-lambda/utils/crypto-util.ts
// AES-256-GCM decrypt for Lambda (mirrors lib/crypto.ts in Next.js)

import { createDecipheriv } from 'crypto';

const ALGORITHM = 'aes-256-gcm';

export function decrypt(encryptedData: string): string {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) throw new Error('ENCRYPTION_KEY not configured');

  const keyBuffer = Buffer.from(key, 'hex');
  if (keyBuffer.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes hex');

  const data = JSON.parse(Buffer.from(encryptedData, 'base64').toString('utf8'));
  const iv = Buffer.from(data.iv, 'hex');
  const tag = Buffer.from(data.tag, 'hex');
  const encrypted = Buffer.from(data.encrypted, 'hex');

  const decipher = createDecipheriv(ALGORITHM, keyBuffer, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}
