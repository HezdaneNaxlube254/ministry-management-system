// Password hashing for Cloudflare Workers — Web Crypto PBKDF2 only
// No Node-only imports — works in any environment

const encoder = new TextEncoder();

async function pbkdf2(password: string, salt: BufferSource, iterations = 100_000): Promise<string> {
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

function hexToBytes(hex: string): BufferSource {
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
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
    const keyHex = await pbkdf2(password, salt);
    return `pbkdf2:${saltHex}:${keyHex}`;
  }

  async verify(password: string, storedHash: string): Promise<boolean> {
    if (!storedHash.startsWith('pbkdf2:')) return false;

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
}
