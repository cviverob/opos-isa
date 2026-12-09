/** Minimal async key/value storage with IndexedDB, localStorage and in-memory backends. */
export interface KeyValueStore {
  readonly kind: 'indexeddb' | 'localstorage' | 'memory';
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
  close(): void;
}

const STORE = 'kv';

const reqToPromise = <T>(req: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });

const txDone = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });

export async function openIndexedDbStore(
  dbName: string,
  factory: IDBFactory | undefined = typeof indexedDB === 'undefined' ? undefined : indexedDB,
): Promise<KeyValueStore> {
  if (!factory) throw new Error('IndexedDB not available');
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = factory.open(dbName, 1);
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE);
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error ?? new Error('IndexedDB open failed'));
    open.onblocked = () => reject(new Error('IndexedDB open blocked'));
  });
  // Another tab/version change: release the connection so we never block it.
  db.onversionchange = () => db.close();
  const store = (mode: IDBTransactionMode) => db.transaction(STORE, mode);
  return {
    kind: 'indexeddb',
    get: (key) => reqToPromise(store('readonly').objectStore(STORE).get(key)),
    async set(key, value) {
      const tx = store('readwrite');
      tx.objectStore(STORE).put(value, key);
      await txDone(tx);
    },
    async remove(key) {
      const tx = store('readwrite');
      tx.objectStore(STORE).delete(key);
      await txDone(tx);
    },
    async keys() {
      return (await reqToPromise(store('readonly').objectStore(STORE).getAllKeys())).map(String);
    },
    close: () => db.close(),
  };
}

export function createLocalStorageStore(prefix: string, storage: Storage): KeyValueStore {
  const full = (k: string) => `${prefix}:${k}`;
  return {
    kind: 'localstorage',
    async get(key) {
      const raw = storage.getItem(full(key));
      if (raw === null) return undefined;
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        return undefined; // corrupt entry: behave as absent
      }
    },
    async set(key, value) {
      storage.setItem(full(key), JSON.stringify(value));
    },
    async remove(key) {
      storage.removeItem(full(key));
    },
    async keys() {
      const out: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k?.startsWith(`${prefix}:`)) out.push(k.slice(prefix.length + 1));
      }
      return out;
    },
    close() {},
  };
}

export function createMemoryStore(): KeyValueStore {
  const map = new Map<string, unknown>();
  return {
    kind: 'memory',
    get: async (k) => (map.has(k) ? structuredClone(map.get(k)) : undefined),
    set: async (k, v) => void map.set(k, structuredClone(v)),
    remove: async (k) => void map.delete(k),
    keys: async () => [...map.keys()],
    close() {},
  };
}

/** Picks IndexedDB, then localStorage, then memory (private mode / blocked storage). */
export async function openStore(
  id: string,
  env: { indexedDB?: IDBFactory; localStorage?: Storage } = {
    indexedDB: typeof indexedDB === 'undefined' ? undefined : indexedDB,
    localStorage: safeLocalStorage(),
  },
): Promise<KeyValueStore> {
  try {
    if (!env.indexedDB) throw new Error("no indexedDB");
    const s = await openIndexedDbStore(id, env.indexedDB);
    // Probe: Safari private modes may open but fail on write.
    await s.set('__probe', 1);
    await s.remove('__probe');
    return s;
  } catch {
    /* fall through */
  }
  try {
    if (env.localStorage) {
      const s = createLocalStorageStore(id, env.localStorage);
      await s.set('__probe', 1);
      await s.remove('__probe');
      return s;
    }
  } catch {
    /* fall through */
  }
  return createMemoryStore();
}

function safeLocalStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** Asks the browser not to evict our data. Never throws; resolves false if unsupported. */
export async function requestPersistentStorage(
  nav: { storage?: { persist?: () => Promise<boolean> } } | undefined = typeof navigator === 'undefined'
    ? undefined
    : navigator,
): Promise<boolean> {
  try {
    return (await nav?.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
