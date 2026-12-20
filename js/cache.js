// Cache di perangkat (IndexedDB): referensi, daftar, detail, direktori. Layar tampil dari cache dulu, server menyusul.
import { lingkunganUji } from './api.js';
const DB = lingkunganUji ? 'copm-v2-uji' : 'copm-v2', STORE = 'kv';
let dbP = null;
function buka() {
  if (dbP) return dbP;
  dbP = new Promise(ok => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch (e) { ok(null); }
  });
  return dbP;
}
const memori = new Map();
export async function ambil(kunci) {
  if (memori.has(kunci)) return memori.get(kunci);
  const db = await buka();
  if (!db) return null;
  return new Promise(ok => {
    const t = db.transaction(STORE).objectStore(STORE).get(kunci);
    t.onsuccess = () => { if (t.result !== undefined) memori.set(kunci, t.result); ok(t.result ?? null); };
    t.onerror = () => ok(null);
  });
}
export async function simpan(kunci, nilai) {
  memori.set(kunci, nilai);
  const db = await buka();
  if (!db) return;
  try { db.transaction(STORE, 'readwrite').objectStore(STORE).put(nilai, kunci); } catch (e) {}
}
export async function kosongkan() {
  memori.clear();
  const db = await buka();
  if (db) try { db.transaction(STORE, 'readwrite').objectStore(STORE).clear(); } catch (e) {}
}
