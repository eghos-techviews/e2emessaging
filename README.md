# WhisperBox — End-to-End Encrypted Messaging

End-To-End Encrypted Messaging, messages are encrypted on the client before they leave your device. The server stores only ciphertext and public keys — it is cryptographically blind to message content.

**Live demo:** [whisperbox-client.vercel.app](https://whisperbox-client.vercel.app) _(deploy after submission)_  
**Backend API:** [whisperbox.koyeb.app](https://whisperbox.koyeb.app/docs)



**Live URL:** https://e2emessaging.vercel.app/
**Github repo:** https://github.com/eghos-techviews/e2emessaging.git

Open [http://localhost:5173](http://localhost:5173).

No environment variables needed — the backend is hosted.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                      │
│                                                              │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────────┐  │
│  │  React   │◄──►│ Zustand Store│◄──►│  Web Crypto API   │  │
│  │   UI     │    │ (auth, chat) │    │ (all crypto ops)  │  │
│  └──────────┘    └──────────────┘    └───────────────────┘  │
│        │                │                      │             │
│        │         ┌──────┘              ┌───────┘             │
│        ▼         ▼                     ▼                     │
│  ┌──────────┐  ┌─────────────┐  ┌───────────────────┐       │
│  │WebSocket │  │ Axios Client│  │    IndexedDB       │       │
│  │(real-time│  │(REST + token│  │ (CryptoKey objects)│       │
│  │ receive) │  │  refresh)   │  │  Private key only  │       │
│  └──────────┘  └─────────────┘  └───────────────────┘       │
└─────────────────────────────────────────────────────────────┘
                          │  HTTPS / WSS only
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                  SERVER (whisperbox.koyeb.app)               │
│                                                              │
│  Stores: ciphertext, IVs, encrypted AES keys, public keys,  │
│          wrapped private keys, JWT tokens                    │
│                                                              │
│  Never sees: plaintext, raw private keys, AES keys          │
└─────────────────────────────────────────────────────────────┘
```

---

## Encryption Flow

### Registration
```
1. Generate RSA-OAEP 2048-bit keypair       (Web Crypto API, client only)
2. Generate 16-byte random PBKDF2 salt
3. PBKDF2(password, salt, 600_000, SHA-256) → AES-GCM wrapping key
4. AES-GCM encrypt(private key)             → wrapped_private_key
5. POST to /auth/register:
      public_key        (SPKI, base64)       ← server stores this
      wrapped_private_key (base64)           ← server stores this (encrypted blob)
      pbkdf2_salt       (base64)             ← server stores this
6. Cache unwrapped CryptoKey in IndexedDB for the session
```

### Login
```
1. POST /auth/login → access_token + refresh_token + key material
2. PBKDF2(password, server_salt) → wrapping key
3. AES-GCM decrypt(wrapped_private_key) → private CryptoKey
4. Store CryptoKey in IndexedDB (non-extractable for use)
5. access_token stored in memory only (never localStorage)
6. refresh_token stored in sessionStorage (clears on tab close)
```

### Sending a Message
```
1. Generate ephemeral AES-GCM-256 key (random, per message)
2. AES-GCM encrypt(plaintext, randomIV)              → ciphertext
3. RSA-OAEP encrypt(aesKey, recipientPublicKey)      → encryptedKey
4. RSA-OAEP encrypt(aesKey, senderPublicKey)         → encryptedKeyForSelf
5. Send payload: { ciphertext, iv, encryptedKey, encryptedKeyForSelf }
   via WebSocket or POST /messages fallback
```

### Receiving / Decrypting a Message
```
If I am the recipient:
  RSA-OAEP decrypt(encryptedKey, myPrivateKey) → aesKey
  AES-GCM decrypt(ciphertext, iv, aesKey)      → plaintext

If I am the sender viewing history:
  RSA-OAEP decrypt(encryptedKeyForSelf, myPrivateKey) → aesKey
  AES-GCM decrypt(ciphertext, iv, aesKey)             → plaintext
```

---

## Key Management

| Material | Storage | Rationale |
|---|---|---|
| RSA private key (CryptoKey) | IndexedDB | Browser-native, survives page refresh, never serialized to string |
| RSA public key (CryptoKey) | IndexedDB + memory | Fetched from server on demand, cached locally |
| wrapped_private_key | Server only | Encrypted blob; useless without password. Enables key recovery if IndexedDB is cleared. |
| pbkdf2_salt | Server only | Required for key derivation; not secret |
| access_token | Memory (JS variable) | Cleared on page unload |
| refresh_token | sessionStorage | Survives refresh within tab; clears on tab close |

**Private keys never exist as raw bytes in user-accessible storage.** They live only as `CryptoKey` objects (a browser opaque handle) or as AES-GCM encrypted blobs.

---

## Security Trade-offs

### What this design gets right
- **Zero-knowledge server** — the server cannot read messages even if breached
- **Password-protected private key** — the wrapped blob on the server is useless without the user's password
- **Per-message symmetric keys** — compromising one message's AES key doesn't affect others
- **No raw key material in localStorage** — common E2EE implementation mistake avoided
- **Token memory isolation** — access tokens don't survive page reload (attacker with XSS gets a short window)

### Conscious trade-offs
- **No key verification / fingerprint UI** — users cannot verify they're talking to who they think. Vulnerable to a server-side MITM (swapped public key). Mitigated in production by key transparency logs.
- **Password-derived wrapping key** — if the server is breached AND the user's password is weak, the wrapped private key can be brute-forced offline. Mitigated by 600k PBKDF2 iterations.
- **RSA-OAEP 2048-bit** — chosen for broad browser support. ECDH+HKDF (X25519) would be more modern and support forward secrecy per-session.
- **No forward secrecy** — using the same long-term RSA keypair means past messages are at risk if the private key is ever compromised. A full Signal-protocol double-ratchet would solve this.

---

## Known Limitations

1. **No key fingerprint verification** — no way to confirm a peer's public key hasn't been swapped by the server.
2. **No forward secrecy** — long-term RSA keypair is reused for all messages.
3. **IndexedDB cleared = re-login required** — if the browser clears IndexedDB (private mode, storage cleanup), the user must re-enter their password to unwrap the key from the server.
4. **Single device** — no multi-device key sync. The key is tied to the browser it was registered on.
5. **No message deletion** — server retains ciphertext indefinitely (backend limitation).
6. **Search is server-side** — user discovery exposes usernames/display names to the server.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | React 19 + TypeScript |
| Build | Vite 8 |
| Styling | Tailwind CSS v4 |
| State | Zustand |
| HTTP | Axios (with token refresh interceptor) |
| Real-time | WebSocket (native) |
| Crypto | Web Crypto API (zero third-party crypto libs) |
| Key storage | IndexedDB via `idb` |

---

## Running Locally

```bash
git clone <repo>
cd e2e-messaging
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Live URL: https://e2emessaging.vercel.app/
Github repo: https://github.com/eghos-techviews/e2emessaging.git

No environment variables needed — the backend is hosted.

## Building for Production

```bash
npm run build

```
