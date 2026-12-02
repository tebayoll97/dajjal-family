const DB_NAME = "dajjal-store-local";
const DB_VERSION = 2;
const STORE_NAME = "orders";
const PROFILE_STORE = "profile";
const CART_STORE = "cart";
function openStoreDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("Penyimpanan lokal tidak tersedia di browser ini."));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: "order_code" });
      if (!db.objectStoreNames.contains(PROFILE_STORE)) db.createObjectStore(PROFILE_STORE, { keyPath: "id" });
      if (!db.objectStoreNames.contains(CART_STORE)) db.createObjectStore(CART_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB gagal dibuka."));
  });
}
function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB gagal memproses data."));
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
  try {
    const rows = await requestResult(db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll());
    return (rows || []).sort((a,b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  } finally { db.close(); }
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
export async function getBuyerProfile() {
  const db = await openStoreDB();
  try { return await requestResult(db.transaction(PROFILE_STORE, "readonly").objectStore(PROFILE_STORE).get("buyer")) || { name: "", email: "" }; }
  finally { db.close(); }
}
export async function saveBuyerProfile(profile) {
  const db = await openStoreDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROFILE_STORE, "readwrite");
    tx.objectStore(PROFILE_STORE).put({ id: "buyer", name: String(profile.name || "").trim().slice(0,100), email: String(profile.email || "").trim().toLowerCase().slice(0,254), updated_at: new Date().toISOString() });
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Data pembeli gagal disimpan.")); };
  });
}
export async function getCart() {
  const db = await openStoreDB();
  try { return await requestResult(db.transaction(CART_STORE, "readonly").objectStore(CART_STORE).getAll()) || []; }
  finally { db.close(); }
}
export async function addCartProduct(product) {
  const db = await openStoreDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CART_STORE, "readwrite");
    tx.objectStore(CART_STORE).put({ id: product.id, slug: product.slug, title: product.title, price: Number(product.price), cover_image_url: product.cover_image_url || null, added_at: new Date().toISOString() });
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Produk gagal ditambahkan ke keranjang.")); };
  });
}
export async function removeCartProduct(id) {
  const db = await openStoreDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CART_STORE, "readwrite");
    tx.objectStore(CART_STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Produk gagal dihapus.")); };
  });
}
export async function clearCart() {
  const db = await openStoreDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CART_STORE, "readwrite");
    tx.objectStore(CART_STORE).clear();
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Keranjang gagal dikosongkan.")); };
  });
}
