// Belum ada server (API_URL kosong di js/config.js). Tidak ada data contoh di sini, supaya tidak ada yang mengira datanya sungguhan.
import { GalatApi } from './api.js';
export async function demoApi() {
  throw new GalatApi('DPI HUB belum tersambung ke server. Admin: isi API_URL di js/config.js (lihat PANDUAN-PEMASANGAN-v2).');
}
