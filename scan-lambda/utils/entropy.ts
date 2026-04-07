// scan-lambda/utils/entropy.ts
// Shannon entropy calculator for secret detection

/**
 * Calculate Shannon entropy of a string.
 * High entropy (>4.5) suggests random data (keys, tokens, passwords).
 */
export function shannonEntropy(str: string): number {
  if (!str || str.length === 0) return 0;

  const freq: Record<string, number> = {};
  for (const char of str) {
    freq[char] = (freq[char] ?? 0) + 1;
  }

  let entropy = 0;
  const len = str.length;
  for (const count of Object.values(freq)) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

/** Charsets for entropy calculation */
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
const HEX_CHARS = '0123456789abcdefABCDEF';

export function base64Entropy(str: string): number {
  const filtered = str.split('').filter((c) => BASE64_CHARS.includes(c)).join('');
  if (filtered.length < 20) return 0;
  return shannonEntropy(filtered);
}

export function hexEntropy(str: string): number {
  const filtered = str.split('').filter((c) => HEX_CHARS.includes(c)).join('');
  if (filtered.length < 20) return 0;
  return shannonEntropy(filtered);
}

/** Check if a string looks like a high-entropy secret */
export function isHighEntropy(str: string, threshold = 4.5): boolean {
  if (str.length < 16) return false;
  return shannonEntropy(str) > threshold;
}
