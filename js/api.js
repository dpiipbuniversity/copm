// Lapisan API: satu pintu ke Worker. Token sesi di header Authorization; Pass Key tidak pernah disimpan.
import { API_URL, API_URL_UJI } from './config.js';

// v2.5: pilihan lingkungan disimpan per tab; sesi & cache lingkungan uji terpisah dari produksi.
const parLingk = new URLSearchParams(location.search).get('lingkungan');
try { if (parLingk === 'uji') sessionStorage.setItem('copm_lingkungan', 'uji'); else if (parLingk === 'produksi') sessionStorage.removeItem('copm_lingkungan'); } catch (e) {}
export const lingkunganUji = (() => { try { return sessionStorage.getItem('copm_lingkungan') === 'uji' && !!API_URL_UJI; } catch (e) { return false; } })();
const KUNCI_SESI = lingkunganUji ? 'copm_sesi_uji' : 'copm_sesi';
export const demo = () => !aturan.url;
// ?api=… hanya untuk uji di komputer sendiri (localhost), supaya tautan palsu tidak bisa mengalihkan Pass Key ke server lain.
const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const aturan = { url: (lokal && new URLSearchParams(location.search).get('api')) || (lingkunganUji ? API_URL_UJI : API_URL) };
let ms = { server: 0, total: 0 };
/** v3.4: alamat gambar foto halaman masuk (GET /api/foto/:id, publik & di-cache). */
export const urlFoto = id => aturan.url ? aturan.url.replace(/\/$/, '') + '/foto/' + encodeURIComponent(id) : '';
export const waktuTerakhir = () => ms;

export function sesi() { try { return JSON.parse(localStorage.getItem(KUNCI_SESI) || 'null'); } catch (e) { return null; } }
export function simpanSesi(s) { try { s ? localStorage.setItem(KUNCI_SESI, JSON.stringify(s)) : localStorage.removeItem(KUNCI_SESI); } catch (e) {} }

export class GalatApi extends Error { constructor(pesan, kolom, jaringan) { super(pesan); this.kolom = kolom || null; this.jaringan = !!jaringan; } }

/** api('aksi', data) → data | lempar GalatApi. Ulang 2× bila jaringan putus (hanya aksi baca). */
export async function api(aksi, data = {}, opsi = {}) {
  if (demo()) { const { demoApi } = await import('./demo.js'); return demoApi(aksi, data); }
  const s = sesi();
  const body = JSON.stringify({ aksi, data: { ...data, ...(s && !s.token ? { _nama: s.nama } : {}) } });
  const baca = /^(init|awal|daftar|detail|cari|notif|versi|perubahan|komentarBaru|akun|statusSistem|dataRekap|ringkas|konfigurasi)/.test(aksi);
  const coba = baca ? 3 : 1;
  for (let i = 0; i < coba; i++) {
    const t0 = performance.now();
    try {
      const r = await fetch(aturan.url, { method: 'POST', headers: { 'content-type': 'application/json', ...(s && s.token ? { authorization: 'Bearer ' + s.token } : {}) }, body, signal: opsi.signal });
      const j = await r.json();
      ms = { server: j.ms || 0, total: Math.round(performance.now() - t0) };
      if (!j.ok) {
        if (/Sesi tidak dikenali|masuk ulang/i.test(j.error || '') && s) document.dispatchEvent(new CustomEvent('copm:sesi-habis'));
        throw new GalatApi(j.error || 'Gagal.', j.kolom);
      }
      return j.data;
    } catch (e) {
      if (e instanceof GalatApi || e.name === 'AbortError') throw e;
      if (i === coba - 1) throw new GalatApi('Tidak terhubung ke server. Periksa internet lalu coba lagi.', null, true);
      await new Promise(r => setTimeout(r, 400 * (i + 1)));
    }
  }
}

/** Unggah 1 berkas: minta token ke Worker → kirim base64 langsung ke jembatan Apps Script (text/plain, tanpa preflight). */
export async function unggah(tiket, berkas, tahap, opsi = {}) {
  if (demo()) { await new Promise(r => setTimeout(r, 400)); return { demo: true, nama_file: berkas.name }; }
  const t = await api('tiketUnggah', { tiket, tahap, baris_massal: opsi.baris_massal || '', nama_asli: berkas.name, mime: berkas.type, ukuran: berkas.size, urutan_antre: opsi.urutan || 0 });
  const b64 = await keBase64(berkas);
  const r = await fetch(t.url_jembatan, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ aksi: 'unggah', token: t.token, data_base64: b64 }) });
  const j = await r.json().catch(() => ({ ok: false, error: 'Jawaban jembatan tidak terbaca.' }));
  if (!j.ok) throw new GalatApi(j.error || 'Unggah gagal.');
  return j.data;
}
/** v3.3: unggah berkas untuk objek selain tiket (tujuan: tim | hibah | dana) lewat jembatan yang sama. */
export async function unggahObjek(opsi, berkas) {
  if (demo()) { await new Promise(r => setTimeout(r, 400)); return { demo: true }; }
  const t = await api('tiketUnggahObjek', { ...opsi, nama_asli: berkas.name, mime: berkas.type, ukuran: berkas.size });
  const b64 = await keBase64(berkas);
  const r = await fetch(t.url_jembatan, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ aksi: 'unggah', token: t.token, data_base64: b64 }) });
  const j = await r.json().catch(() => ({ ok: false, error: 'Jawaban jembatan tidak terbaca.' }));
  if (!j.ok) throw new GalatApi(j.error || 'Unggah gagal.');
  return j.data;
}
export async function unduhZip(tiket) {
  const t = await api('unduhZip', { tiket });
  const r = await fetch(t.url_jembatan, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ aksi: 'zip', token: t.token }) });
  const j = await r.json();
  if (!j.ok) throw new GalatApi(j.error || 'ZIP gagal.');
  return j.data;
}
function keBase64(berkas) {
  return new Promise((ok, gagal) => {
    const fr = new FileReader();
    fr.onload = () => ok(String(fr.result).split(',')[1]);
    fr.onerror = () => gagal(new GalatApi('Berkas tidak bisa dibaca.'));
    fr.readAsDataURL(berkas);
  });
}

/** v3.4: sinkron manual nomor surat + cermin Sheet lewat jembatan (bisa makan waktu ±10–60 detik). */
export async function sinkronSekarang() {
  const t = await api('mintaSinkron');
  const r = await fetch(t.url_jembatan, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ aksi: 'sinkron', token: t.token }) });
  const j = await r.json().catch(() => ({ ok: false, error: 'Jawaban jembatan tidak terbaca.' }));
  if (!j.ok) throw new GalatApi(/Aksi tidak dikenal/.test(j.error || '') ? 'Jembatan Apps Script belum diperbarui ke DPI HUB 2.0 (lihat panduan pasang, langkah jembatan).' : (j.error || 'Sinkron gagal.'));
  return j.data;
}
