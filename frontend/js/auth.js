// Halaman masuk & daftar
import { api } from './api.js';
import { h, jalankan, kosongkan } from './ui.js';

const kartu = document.getElementById('kartu-masuk');
const params = new URLSearchParams(location.search);
const state = {
  peran: params.get('peran') === 'guru' ? 'guru' : 'siswa',
  mode: 'masuk',
};

// Sudah login? langsung ke dashboard
api.get('/api/auth/saya')
  .then((s) => location.replace(`/${s.role}.html`))
  .catch(() => gambar());

function medan(id, label, atribut = {}) {
  return h('div', { class: 'medan' },
    h('label', { for: id }, label),
    h('input', { class: 'input', id, name: id, required: true, ...atribut }));
}

function gambar() {
  const masuk = state.mode === 'masuk';
  const galat = h('p', { class: 'pesan-galat', role: 'alert' });
  const kirim = h('button', { class: 'tombol tombol-penuh', type: 'submit' },
    masuk ? 'Masuk ke Arena' : 'Buat akun');

  const form = h('form', { novalidate: true },
    !masuk && medan('nama', 'Nama lengkap', { autocomplete: 'name', maxlength: 80 }),
    medan('username', 'Username', { autocomplete: 'username', maxlength: 30 }),
    !masuk && medan('email', 'Email', { type: 'email', autocomplete: 'email', maxlength: 100 }),
    medan('password', 'Password', {
      type: 'password', maxlength: 72,
      autocomplete: masuk ? 'current-password' : 'new-password',
    }),
    !masuk && h('p', { class: 'teks-kecil' },
      'Minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.'),
    !masuk && state.peran === 'guru' && medan('kodeGuru', 'Kode undangan guru',
      { type: 'password', autocomplete: 'off' }),
    galat, kirim);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    galat.textContent = '';
    const v = Object.fromEntries(new FormData(form));
    jalankan(kirim, async () => {
      try {
        if (masuk) {
          const r = await api.post('/api/auth/masuk', { role: state.peran, ...v });
          location.replace(`/${r.role}.html`);
        } else {
          await api.post('/api/auth/daftar', { role: state.peran, ...v });
          state.mode = 'masuk';
          gambar();
        }
      } catch (err) {
        galat.textContent = err.message;
      }
    });
  });

  const segmen = h('div', { class: 'segmen', role: 'group', 'aria-label': 'Pilih peran' },
    ['siswa', 'guru'].map((p) => h('button', {
      type: 'button', 'aria-pressed': String(state.peran === p),
      onclick: () => { state.peran = p; gambar(); },
    }, p === 'siswa' ? 'Saya Siswa' : 'Saya Guru')));

  kosongkan(kartu).append(
    h('div', { class: 'merek' }, h('span', { class: 'logo' }, '{#}'), 'Arena Kuis C#'),
    h('p', { class: 'sapaan' }, masuk ? 'Siap uji kemampuan C#-mu?' : 'Gabung dan mulai belajar.'),
    segmen, form,
    h('p', { class: 'ganti-mode' },
      masuk ? 'Belum punya akun? ' : 'Sudah punya akun? ',
      h('button', { type: 'button',
        onclick: () => { state.mode = masuk ? 'daftar' : 'masuk'; gambar(); } },
      masuk ? 'Daftar sekarang' : 'Masuk')));
}
