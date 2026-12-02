// Password hashing that works in Node AND Cloudflare Workers.
// Uses Web Crypto PBKDF2 for new hashes (universal compatibility).
// Falls back to scrypt for legacy hashes so existing accounts still work.

import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const encoder = new TextEncoder();

async function pbkdf2(password: string, salt: Uint8Array, iterations = 100_000): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );

  return Array.from(new Uint8Array(derivedBits))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return bytes;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export class NodeHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    // New PBKDF2 format: "pbkdf2:salt:key"
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
    const keyHex = await pbkdf2(password, salt);
    return `pbkdf2:${saltHex}:${keyHex}`;
  }

  async verify(password: string, storedHash: string): Promise<boolean> {
    // New PBKDF2 format
    if (storedHash.startsWith('pbkdf2:')) {
      const parts = storedHash.split(':');
      const saltHex = parts[1];
      const keyHex = parts[2];
      if (!saltHex || !keyHex) return false;

      const salt = hexToBytes(saltHex);
      const computedHex = await pbkdf2(password, salt);

      if (computedHex.length !== keyHex.length) return false;
      let diff = 0;
      for (let i = 0; i < computedHex.length; i++) {
        diff |= computedHex.charCodeAt(i) ^ keyHex.charCodeAt(i);
      }
      return diff === 0;
    }

    // Legacy scrypt format: "salt:key"
    const [salt, key] = storedHash.split(':');
    if (!salt || !key) return false;
    try {
      const keyBuffer = Buffer.from(key, 'hex');
      const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
      return timingSafeEqual(keyBuffer, derivedKey);
    } catch {
      return false;
    }
  }
}
