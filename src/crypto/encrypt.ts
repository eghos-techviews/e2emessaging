import type { EncryptedPayload } from '../api/types';

export async function encryptMessage(
  plaintext: string,
  recipientPublicKey: CryptoKey,
  senderPublicKey: CryptoKey,
): Promise<EncryptedPayload> {
  const enc = new TextEncoder();

  // 1. Generate ephemeral AES-GCM-256 key for this message
  const aesKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt'],
  );

  // 2. Encrypt plaintext
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertextBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    enc.encode(plaintext),
  );

  // 3. Export raw AES key so we can RSA-encrypt it
  const rawAesKey = await crypto.subtle.exportKey('raw', aesKey);

  // 4. RSA-OAEP encrypt the AES key for recipient and for self
  const [encryptedKeyBuf, encryptedKeyForSelfBuf] = await Promise.all([
    crypto.subtle.encrypt({ name: 'RSA-OAEP' }, recipientPublicKey, rawAesKey),
    crypto.subtle.encrypt({ name: 'RSA-OAEP' }, senderPublicKey, rawAesKey),
  ]);

  const toB64 = (buf: ArrayBuffer | Uint8Array) => {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    return btoa(String.fromCharCode(...bytes));
  };

  return {
    ciphertext: toB64(ciphertextBuf),
    iv: toB64(iv),
    encryptedKey: toB64(encryptedKeyBuf),
    encryptedKeyForSelf: toB64(encryptedKeyForSelfBuf),
  };
}
