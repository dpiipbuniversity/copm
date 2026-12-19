// Tema sebelum halaman tergambar supaya tidak berkedip (berkas terpisah karena CSP melarang skrip sebaris).
try { var t = localStorage.getItem('copm_tema'); if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'gelap' : 'terang'; document.documentElement.setAttribute('data-tema', t); } catch (e) {}
