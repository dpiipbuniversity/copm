// Cangkang aplikasi: sesi, referensi (cache-first), router hash, tata letak, lonceng (versiData saat tab aktif).
import { api, sesi, simpanSesi, demo, waktuTerakhir, GalatApi } from './api.js';
import * as cache from './cache.js';
import { esc, ikon, toast, inisial, $, modal } from './ui.js';
import { VERSI_WEB } from './config.js';

export const app = {
  ref: null, sesi: sesi(), versi: 0,
  get admin() { return !!(this.sesi && this.sesi.peran === 'admin'); },
  get nama() { return this.sesi ? this.sesi.nama : ''; },
  muatUlang: () => tampil(),
  segarkanRef: async () => { app.ref = await api('init'); await cache.simpan('ref', app.ref); }
};

const RUTE = {
  masuk: () => import('./hal/masuk.js'), beranda: () => import('./hal/beranda.js'), ajukan: () => import('./hal/ajukan.js'),
  tiket: () => import('./hal/tiket.js'), arsip: () => import('./hal/arsip.js'), nomor: () => import('./hal/nomor.js'),
  direktori: () => import('./hal/direktori.js'), lainnya: () => import('./hal/lainnya.js'), pengguna: () => import('./hal/pengguna.js')
};
const MENU = [['beranda', 'Beranda', 'rumah'], ['arsip', 'Arsip', 'arsip'], ['nomor', 'Nomor surat', 'nomor'], ['direktori', 'Direktori', 'orang'], ['lainnya', 'Lainnya', 'lain']];

function rute() {
  const [nama, ...sisa] = location.hash.replace(/^#\/?/, '').split('/');
  return { nama: RUTE[nama] ? nama : 'beranda', param: sisa.map(decodeURIComponent) };
}
export function pergi(jalur) { if (location.hash !== '#/' + jalur) location.hash = '#/' + jalur; else tampil(); }

function kerangka(aktif) {
  const menu = (cls) => MENU.map(([k, l, i]) => `<a href="#/${k}" ${aktif === k ? 'aria-current="page"' : ''}>${ikon(i, cls ? 20 : 18)}<span>${l}</span></a>`).join('');
  return `<div class="kerangka-app">
    <aside class="sisi" aria-label="Navigasi">
      <a class="merek" href="#/beranda"><img src="img/emblem.webp" alt="Emblem IPB" width="36" height="36"><span><b>COPM</b><span>Direktorat Pendidikan Internasional</span></span></a>
      <nav class="nav" aria-label="Menu utama">${menu()}</nav>
      <div class="pengguna-kartu"><a href="#/lainnya" class="ke-akun" title="Pengaturan akun"><span class="avatar">${esc(inisial(app.nama))}</span>
        <span style="min-width:0;flex:1"><b class="potong" style="display:block;font-size:13px">${esc(app.nama)}</b><span class="meta">${app.admin ? 'Admin' : 'Staf'}${demo() ? ' · demo' : ''} · Akun →</span></span></a>
        <button class="tombol ikon hantu" type="button" data-tema aria-label="Ganti tema terang/gelap">${ikon(document.documentElement.dataset.tema === 'gelap' ? 'matahari' : 'bulan')}</button></div>
    </aside>
    <main class="utama" id="isi" tabindex="-1"><div class="wadah" id="halaman"></div>
      <p class="kaki">COPM v${VERSI_WEB}${app.admin ? ` · <span id="ukur-ms"></span>` : ''}</p></main>
    <nav class="nav-bawah" aria-label="Menu utama (HP)">${menu(true)}</nav>
  </div>`;
}

let ruteAktif = null;
async function tampil() {
  const r = rute();
  const root = document.getElementById('app');
  if (!app.sesi) {
    if (r.nama !== 'masuk') { location.replace('#/masuk'); }
    const m = await RUTE.masuk();
    root.innerHTML = '<div id="halaman"></div>';
    return m.render(document.getElementById('halaman'), app, []);
  }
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
