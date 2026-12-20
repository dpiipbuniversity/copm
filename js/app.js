// Cangkang aplikasi: sesi, referensi (cache-first), router hash, tata letak, lonceng (versiData saat tab aktif).
import { api, sesi, simpanSesi, demo, waktuTerakhir, GalatApi, lingkunganUji } from './api.js';
import * as cache from './cache.js';
import { esc, ikon, toast, inisial, $, modal } from './ui.js';
import { VERSI_WEB } from './config.js';

// v2.4 (#10): galat browser dikirim ke Log galat admin (maks. 5 per sesi halaman, tanpa duplikat, tanpa memblokir).
const galatTerkirim = new Set();
function kirimGalat(pesan, detail) {
  try {
    const kunci = String(pesan).slice(0, 120);
    if (!pesan || galatTerkirim.has(kunci) || galatTerkirim.size >= 5 || /^(Script error|ResizeObserver)/.test(kunci)) return;
    galatTerkirim.add(kunci);
    api('catatGalat', { pesan: String(pesan), detail: String(detail || '').slice(0, 1500), halaman: location.hash.slice(0, 200), versi: VERSI_WEB }).catch(() => {});
  } catch (e) {}
}
window.addEventListener('error', e => kirimGalat(e.message, (e.error && e.error.stack) || `${e.filename}:${e.lineno}:${e.colno}`));
window.addEventListener('unhandledrejection', e => { const r = e.reason || {}; if (r instanceof GalatApi) return; kirimGalat(r.message || String(r), r.stack); });

export const app = {
  ref: null, sesi: sesi(), versi: 0,
  get admin() { return !!(this.sesi && this.sesi.peran === 'admin'); },
  get nama() { return this.sesi ? this.sesi.nama : ''; },
  muatUlang: () => tampil(),
  get peran() { return (this.sesi && this.sesi.peran) || 'staf'; },
  /** v2.5: izin dari server (matriks peran, bisa diubah admin). */
  izin(k) { return !!(this.ref && this.ref.sesi && (this.ref.sesi.izin || []).includes(k)); },
  fitur(k) { return !!(this.ref && this.ref.pengaturan && /^(ya|true|1)$/i.test(String(this.ref.pengaturan[k] || ''))); },
  segarkanRef: async () => {
    app.ref = await api('init'); await cache.simpan('ref', app.ref);
    segarkanMenu();
    // sesi lokal ada tetapi server tidak mengenalinya lagi (mis. Pass Key kini wajib) → minta masuk ulang
    if (app.sesi && !app.ref.sesi && !demo()) document.dispatchEvent(new CustomEvent('copm:sesi-habis'));
    else if (app.sesi && app.ref.sesi && app.ref.sesi.peran !== app.sesi.peran) { app.sesi = { ...app.sesi, peran: app.ref.sesi.peran }; simpanSesi(app.sesi); }
  }
};

const RUTE = {
  masuk: () => import('./hal/masuk.js'), beranda: () => import('./hal/beranda.js'), ajukan: () => import('./hal/ajukan.js'),
  tiket: () => import('./hal/tiket.js'), arsip: () => import('./hal/arsip.js'), nomor: () => import('./hal/nomor.js'),
  direktori: () => import('./hal/direktori.js'), lainnya: () => import('./hal/lainnya.js'), pengguna: () => import('./hal/pengguna.js'),
  tim: () => import('./hal/tim.js'), dana: () => import('./hal/dana.js'), kegiatan: () => import('./hal/kegiatan.js'),
  hibah: () => import('./hal/hibah.js'), usulan: () => import('./hal/usulan.js'), admin: () => import('./hal/admin.js')
};
const MENU = [['beranda', 'Beranda', 'rumah'], ['arsip', 'Arsip', 'arsip'], ['nomor', 'Nomor surat', 'nomor'], ['direktori', 'Direktori', 'orang'], ['lainnya', 'Lainnya', 'lain']];

function rute() {
  const [nama, ...sisa] = location.hash.replace(/^#\/?/, '').split('/');
  return { nama: RUTE[nama] ? nama : 'beranda', param: sisa.map(decodeURIComponent) };
}
export function pergi(jalur) { if (location.hash !== '#/' + jalur) location.hash = '#/' + jalur; else tampil(); }

function kerangka(aktif) {
  const tambahan = [['tim', 'Tim DPI', 'orang']];
  if (app.ref && app.ref.pengaturan && app.ref.pengaturan.modul_dana !== 'tidak' && app.izin('dana_ajukan')) tambahan.push(['dana', 'Kegiatan & Dana', 'kalender']);
  if (app.fitur('modul_program') && app.izin('hibah_lihat')) tambahan.push(['hibah', 'Hibah', 'piala']);
  if (app.admin) tambahan.push(['admin', 'Admin', 'gir']);
  const daftar = cls => cls ? (app.admin ? [...MENU.slice(0, 4), ['admin', 'Admin', 'gir'], MENU[4]] : MENU) : [...MENU.slice(0, 4), ...tambahan, MENU[4]];
  const induk = { kegiatan: 'dana', usulan: 'hibah', pengguna: 'admin' };
  const menu = (cls) => daftar(cls).map(([k, l, i]) => `<a href="#/${k}" title="${l}" ${aktif === k || induk[aktif] === k ? 'aria-current="page"' : ''}>${ikon(i, cls ? 20 : 18)}<span>${l}</span></a>`).join('');
  return `${lingkunganUji ? '<div class="pita-uji" role="status">LINGKUNGAN UJI · data di sini terpisah dari DPI HUB yang dipakai staf · <a href="?lingkungan=produksi#/beranda">Kembali ke produksi</a></div>' : ''}<div class="kerangka-app${sisiLipat() ? ' sisi-lipat' : ''}">
    <aside class="sisi" aria-label="Navigasi">
      <button type="button" class="tombol-lipat" data-lipat aria-label="${sisiLipat() ? 'Buka' : 'Lipat'} menu samping (Ctrl B)" aria-expanded="${!sisiLipat()}" title="Lipat / buka menu (Ctrl B)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/><path class="panah-lipat" d="M15 10l-2 2 2 2"/></svg></button>
      <a class="merek" href="#/beranda"><img src="img/emblem.webp" alt="Emblem IPB" width="36" height="36"><span><b>DPI HUB</b><span>Direktorat Pendidikan Internasional</span></span></a>
      <button type="button" class="tombol-cari-global" data-cari-global>${ikon('cari', 16)}<span>Cari semua</span><kbd>Ctrl K</kbd></button>
      <nav class="nav" aria-label="Menu utama">${menu()}</nav>
      <div class="pengguna-kartu"><a href="#/lainnya" class="ke-akun" title="Pengaturan akun"><span class="avatar">${esc(inisial(app.nama))}</span>
        <span style="min-width:0;flex:1"><b class="potong" style="display:block;font-size:13px">${esc(app.nama)}</b><span class="meta">${({ admin: 'Admin', pimpinan: 'Pimpinan', keuangan: 'Keuangan' })[app.peran] || 'Staf'}${demo() ? ' · demo' : ''}${lingkunganUji ? ' · UJI' : ''} · Akun →</span></span></a>
        <button class="tombol ikon hantu" type="button" data-tema aria-label="Ganti tema terang/gelap">${ikon(document.documentElement.dataset.tema === 'gelap' ? 'matahari' : 'bulan')}</button></div>
    </aside>
    <main class="utama" id="isi" tabindex="-1"><div class="wadah" id="halaman"></div>
      <p class="kaki">DPI HUB v${VERSI_WEB}${app.admin ? ` · <span id="ukur-ms"></span>` : ''}</p></main>
    <nav class="nav-bawah" aria-label="Menu utama (HP)">${menu(true)}</nav>
  </div>`;
}

let ruteAktif = null;
// v3.4 (perbaikan bug): menu kiri & bawah dibangun ulang saat referensi/izin berubah (mis. sakelar modul, peran, naik versi),
// tanpa perlu muat ulang atau bersihkan cache.
function segarkanMenu() {
  const k = document.querySelector('.kerangka-app'); if (!k || !app.sesi) return;
  const sementara = document.createElement('div'); sementara.innerHTML = kerangka(ruteAktif);
  const navBaru = sementara.querySelector('.nav'), bawahBaru = sementara.querySelector('.nav-bawah'), kartuBaru = sementara.querySelector('.pengguna-kartu .meta');
  const nav = k.querySelector('.nav'), bawah = k.querySelector('.nav-bawah'), kartu = k.querySelector('.pengguna-kartu .meta');
  if (nav && navBaru && nav.innerHTML !== navBaru.innerHTML) nav.innerHTML = navBaru.innerHTML;
  if (bawah && bawahBaru && bawah.innerHTML !== bawahBaru.innerHTML) bawah.innerHTML = bawahBaru.innerHTML;
  if (kartu && kartuBaru && kartu.innerHTML !== kartuBaru.innerHTML) kartu.innerHTML = kartuBaru.innerHTML;
}
document.addEventListener('copm:menu-segar', segarkanMenu);
async function tampil() {
  const r = rute();
  const root = document.getElementById('app');
  if (!app.sesi) {
    if (r.nama !== 'masuk') { location.replace('#/masuk'); }
    const m = await RUTE.masuk();
    root.innerHTML = '<div id="halaman"></div>';
    return m.render(document.getElementById('halaman'), app, []);
  }
  // v3.4: admin bisa melihat halaman masuk tanpa keluar (#/masuk/pratinjau) untuk mengecek foto
  if (r.nama === 'masuk' && r.param[0] === 'pratinjau') { const m = await RUTE.masuk(); ruteAktif = null; root.innerHTML = '<div id="halaman"></div>'; return m.render(document.getElementById('halaman'), app, ['pratinjau']); }
  if (r.nama === 'masuk') return pergi('beranda');
  if (ruteAktif !== r.nama || !document.getElementById('halaman')) {
    root.innerHTML = kerangka(r.nama);
    root.querySelector('[data-tema]').addEventListener('click', gantiTema);
  }
  ruteAktif = r.nama;
  const wadah = document.getElementById('halaman');
  try {
    const m = await RUTE[r.nama]();
    await m.render(wadah, app, r.param);
  } catch (e) {
    console.error(e);
    wadah.innerHTML = `<div class="kartu pad"><h2>Halaman gagal dimuat</h2><p class="redup">${esc(e.message || e)}</p><button class="tombol" type="button" data-muat>Muat ulang</button></div>`;
    wadah.querySelector('[data-muat]').onclick = () => location.reload();
  }
  const u = document.getElementById('ukur-ms'); if (u) { const w = waktuTerakhir(); u.textContent = `server ${w.server} ms · total ${w.total} ms`; }
  segarkanLonceng();
}

// v3.3: sidebar bisa dilipat jadi rel ikon. Animasi lewat View Transitions (snapshot → transform/opacity), tanpa animasi lebar.
function sisiLipat() { try { return localStorage.getItem('copm_sisi') === 'lipat'; } catch (e) { return false; } }
function lipatSisi() {
  const k = document.querySelector('.kerangka-app'); if (!k) return;
  const ganti = () => {
    const lipat = !k.classList.contains('sisi-lipat');
    k.classList.toggle('sisi-lipat', lipat);
    try { localStorage.setItem('copm_sisi', lipat ? 'lipat' : 'buka'); } catch (e) {}
    const b = k.querySelector('[data-lipat]'); if (b) { b.setAttribute('aria-expanded', String(!lipat)); b.setAttribute('aria-label', (lipat ? 'Buka' : 'Lipat') + ' menu samping (Ctrl B)'); }
  };
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !tenang) document.startViewTransition(ganti); else ganti();
}
document.addEventListener('click', e => { if (e.target.closest('[data-lipat]')) lipatSisi(); });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && app.sesi) { e.preventDefault(); lipatSisi(); } });

function gantiTema() {
  const baru = document.documentElement.dataset.tema === 'gelap' ? 'terang' : 'gelap';
  document.documentElement.dataset.tema = baru;
  try { localStorage.setItem('copm_tema', baru); } catch (e) {}
  this.innerHTML = ikon(baru === 'gelap' ? 'matahari' : 'bulan');
}

// ---------------------------------------------------------------- lonceng & sinkron (hanya saat tab terlihat)
let lonceng = { jumlah: 0, item: [] };
export const dataLonceng = () => lonceng;
async function segarkanLonceng() {
  if (!app.sesi || document.hidden) return;
  try {
    const v = await api('versiData');
    const berubah = v.versi !== app.versi;
    if (v.versi_ref !== (app.ref && app.ref.versi_ref)) app.segarkanRef().catch(() => {});
    if (berubah || !app.versi) {
      const awal = app.versi;
      app.versi = v.versi;
      lonceng = await api('notif');
      document.dispatchEvent(new CustomEvent('copm:lonceng', { detail: lonceng }));
      if (awal && berubah) document.dispatchEvent(new CustomEvent('copm:data-berubah'));
    }
  } catch (e) { /* diam: dicoba lagi berikutnya */ }
}
setInterval(segarkanLonceng, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) segarkanLonceng(); });
document.addEventListener('copm:sesi-habis', () => {
  simpanSesi(null); app.sesi = null; toast('Sesi berakhir. Silakan masuk lagi.', { galat: true }); pergi('masuk');
});

export async function keluar() {
  try { await api('keluar'); } catch (e) {}
  simpanSesi(null); app.sesi = null; await cache.kosongkan(); pergi('masuk');
}
export async function setelahMasuk(s) {
  simpanSesi(s); app.sesi = s; app.versi = 0;
  await app.segarkanRef();
  pergi('beranda');
}

// ---------------------------------------------------------------- mulai
(async function mulai() {
  app.ref = await cache.ambil('ref');
  if (!app.ref) { try { await app.segarkanRef(); } catch (e) { if (!(e instanceof GalatApi)) throw e; } }
  else app.segarkanRef().catch(() => {});
  window.addEventListener('hashchange', tampil);
  await tampil();
  if ('serviceWorker' in navigator && !demo() && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

// v2.6: pencarian global — Ctrl/⌘ K atau "/" (bila tidak sedang mengetik), atau tombol "Cari semua".
const bukaCari = () => { if (app.sesi) import('./cari.js').then(m => m.buka()); };
document.addEventListener('keydown', e => {
  const ketik = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') || (document.activeElement || {}).isContentEditable;
  if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !ketik)) { e.preventDefault(); bukaCari(); }
});
document.addEventListener('click', e => { if (e.target.closest('[data-cari-global]')) bukaCari(); });
