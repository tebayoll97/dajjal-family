const DB_NAME = "dajjal-store-local";
const DB_VERSION = 1;
const STORE_NAME = "orders";
function openStoreDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("Penyimpanan lokal tidak tersedia di browser ini."));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: "order_code" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB gagal dibuka."));
  });
}
export async function saveLocalOrder(order) {
  const db = await openStoreDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put({ ...order, updated_local_at: new Date().toISOString() });
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Riwayat pesanan gagal disimpan.")); };
  });
}
export async function getLocalOrders() {
  const db = await openStoreDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
    request.onsuccess = () => { db.close(); resolve((request.result || []).sort((a,b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))); };
    request.onerror = () => { db.close(); reject(request.error || new Error("Riwayat pesanan gagal dibaca.")); };
  });
}
export async function updateLocalOrder(orderCode, patch) {
  const db = await openStoreDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(orderCode);
    request.onsuccess = () => { if (request.result) store.put({ ...request.result, ...patch, updated_local_at: new Date().toISOString() }); };
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Riwayat pesanan gagal diperbarui.")); };
  });
}
