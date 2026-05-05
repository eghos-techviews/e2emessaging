import { openDB, type IDBPDatabase } from 'idb';

const DB_NAME = 'whisperbox-keys';
const DB_VERSION = 1;
const STORE = 'keys';

let _db: IDBPDatabase | null = null;

async function getDb(): Promise<IDBPDatabase> {
  if (!_db) {
    _db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore(STORE);
      },
    });
  }
  return _db;
}

export async function storeKey(id: string, key: CryptoKey): Promise<void> {
  const db = await getDb();
  await db.put(STORE, key, id);
}

export async function loadKey(id: string): Promise<CryptoKey | undefined> {
  const db = await getDb();
  return db.get(STORE, id);
}

export async function deleteKey(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE, id);
}

export async function clearAllKeys(): Promise<void> {
  const db = await getDb();
  await db.clear(STORE);
}

// Helpers for the current session's keypair
export const PRIVATE_KEY_ID = (userId: string) => `privkey:${userId}`;
export const PUBLIC_KEY_ID = (userId: string) => `pubkey:${userId}`;
