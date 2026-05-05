// All key operations use Web Crypto API exclusively.
// Private keys never exist as raw bytes in memory — only as CryptoKey objects
// or AES-GCM wrapped blobs stored on the server.

const RSA_PARAMS: RsaHashedKeyGenParams = {
  name: 'RSA-OAEP',
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: 'SHA-256',
};

const PBKDF2_ITERATIONS = 600_000;

export async function generateKeypair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(RSA_PARAMS, true, ['encrypt', 'decrypt']);
}

export async function exportPublicKey(key: CryptoKey): Promise<string> {
  const spki = await crypto.subtle.exportKey('spki', key);
  return btoa(String.fromCharCode(...new Uint8Array(spki)));
}

export async function importPublicKey(b64: string): Promise<CryptoKey> {
  const binary = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('spki', binary, RSA_PARAMS, true, ['encrypt']);
}

export async function exportPrivateKey(key: CryptoKey): Promise<ArrayBuffer> {
  return crypto.subtle.exportKey('pkcs8', key);
}

export async function importPrivateKey(pkcs8: ArrayBuffer): Promise<CryptoKey> {
  return crypto.subtle.importKey('pkcs8', pkcs8, RSA_PARAMS, true, ['decrypt']);
}

// ── Password-based key wrapping ──────────────────────────────────────────────

export function generateSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(16));
}

async function deriveWrappingKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

export async function wrapPrivateKey(
  privateKey: CryptoKey,
  password: string,
  salt: Uint8Array,
): Promise<{ wrappedKey: string; salt: string }> {
  const wrappingKey = await deriveWrappingKey(password, salt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = await crypto.subtle.wrapKey('pkcs8', privateKey, wrappingKey, {
    name: 'AES-GCM',
    iv,
  });
  // Prepend iv to wrapped blob so we can recover it on unwrap
  const combined = new Uint8Array(iv.byteLength + wrapped.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(wrapped), iv.byteLength);
  return {
    wrappedKey: btoa(String.fromCharCode(...combined)),
    salt: btoa(String.fromCharCode(...salt)),
  };
}

export async function unwrapPrivateKey(
  wrappedKeyB64: string,
  password: string,
  saltB64: string,
): Promise<CryptoKey> {
  const combined = Uint8Array.from(atob(wrappedKeyB64), (c) => c.charCodeAt(0));
  const iv = combined.slice(0, 12);
  const wrappedKey = combined.slice(12);
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const wrappingKey = await deriveWrappingKey(password, salt);
  return crypto.subtle.unwrapKey(
    'pkcs8',
    wrappedKey,
    wrappingKey,
    { name: 'AES-GCM', iv },
    RSA_PARAMS,
    true,
    ['decrypt'],
  );
}
