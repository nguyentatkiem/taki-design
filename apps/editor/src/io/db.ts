// A small promise wrapper around IndexedDB for OpenTempl's app level data. Each
// design's content lives in its own y-indexeddb database; this one holds the
// index of designs, thumbnails, the uploads library, brand kits, versions and
// video clips (media).

const DB_NAME = 'taki-design'; // legacy name kept on purpose, renaming it would orphan saved designs
const VERSION = 2;
export type StoreName = 'designs' | 'thumbs' | 'uploads' | 'brand' | 'versions' | 'settings' | 'media';

let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of ['designs', 'thumbs', 'uploads', 'brand', 'versions', 'settings', 'media'] as StoreName[])
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

function tx<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const s = t.objectStore(store);
        const req = fn(s);
        t.oncomplete = () => resolve(req ? (req.result as T) : (undefined as T));
        t.onerror = () => reject(t.error);
      }),
  );
}

export const db = {
  get: <T>(store: StoreName, key: string) => tx<T>(store, 'readonly', (s) => s.get(key)),
  set: (store: StoreName, key: string, value: unknown) => tx(store, 'readwrite', (s) => s.put(value, key)),
  del: (store: StoreName, key: string) => tx(store, 'readwrite', (s) => s.delete(key)),
  all: <T, R = T>(store: StoreName, range?: IDBKeyRange, project?: (value:T)=>R) =>
    open().then(
      (d) =>
        new Promise<{ key: string; value: R }[]>((resolve, reject) => {
          const out: { key: string; value: R }[] = [];
          const req = d.transaction(store).objectStore(store).openCursor(range);
          req.onsuccess = () => {
            const c = req.result;
            if (c) {
              out.push({ key: String(c.key), value: project ? project(c.value as T) : c.value as R });
              c.continue();
            } else resolve(out);
          };
          req.onerror = () => reject(req.error);
        }),
    ),
};

// Serialize read/modify/write in one IndexedDB transaction, including across tabs.
export async function changeSettingList(key: string, members: string[], toggle: boolean): Promise<string[]> {
  const database = await open();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('settings', 'readwrite');
    const store = transaction.objectStore('settings');
    const read = store.get(key);
    let result: string[];
    read.onsuccess = () => {
      const values = new Set<string>(Array.isArray(read.result) ? read.result : []);
      for (const member of members) {
        if (toggle && values.has(member)) values.delete(member);
        else values.add(member);
      }
      result = [...values];
      store.put(result, key);
    };
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function workspaceWrite<T>(stores:StoreName[],work:(tx:IDBTransaction)=>Promise<T>):Promise<T>{
  const connection=await open()
  const tx=connection.transaction(stores,'readwrite')
  const done=new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('Giao dịch đã bị hủy.'))})
  try{
    const [value]=await Promise.all([work(tx),done])
    return value
  }catch(e){try{tx.abort()}catch{};throw e}
}
