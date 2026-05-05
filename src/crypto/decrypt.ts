import type { EncryptedPayload } from '../api/types';

export async function decryptMessage(
  payload: EncryptedPayload,
  privateKey: CryptoKey,
  isSender: boolean,
): Promise<string> {
  const fromB64 = (b64: string) =>
    Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

  const encryptedKeyB64 = isSender ? payload.encryptedKeyForSelf : payload.encryptedKey;
  const encryptedKeyBytes = fromB64(encryptedKeyB64);

  // 1. Decrypt the AES key using our RSA private key
  const rawAesKey = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    encryptedKeyBytes,
  );

  // 2. Import the AES key
  const aesKey = await crypto.subtle.importKey(
    'raw',
    rawAesKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );

  // 3. Decrypt the ciphertext
  const iv = fromB64(payload.iv);
  const ciphertext = fromB64(payload.ciphertext);
  const plaintextBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext,
  );

  return new TextDecoder().decode(plaintextBuf);
}
