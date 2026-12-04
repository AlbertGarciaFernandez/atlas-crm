// A separate IndexedDB database for restored archive copies. It is never the live workspace
// ('atlas-crm-demo-v1'), so restoring cannot replace or change the original data.
const DB = 'atlas-crm-restored-copies-v1',
  STORE = 'copies';
export type RestoredCopy = {
  id: string;
  restoredAt: string;
  fileName: string;
  summary: unknown;
  workspace: unknown;
};
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(STORE, {keyPath: 'id'});
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(Error('Close other Atlas tabs and try again.'));
  });
}
export async function saveRestoredCopy(copy: RestoredCopy) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).add(copy);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(
          tx.error ?? Error('Could not store the restored copy (storage quota or permission).'),
        );
    });
  } finally {
    db.close();
  }
}
export async function listRestoredCopies(): Promise<Omit<RestoredCopy, 'workspace'>[]> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const g = db.transaction(STORE).objectStore(STORE).getAll();
      g.onsuccess = () =>
        resolve((g.result as RestoredCopy[]).map(({workspace: _, ...rest}) => rest));
      g.onerror = () => reject(g.error);
    });
  } finally {
    db.close();
  }
}
