// Kelola kelas: buat kelas + kode unik, lihat dan keluarkan siswa
import { api } from '../api.js';
import {
  h, toast, jalankan, konfirmasi, bukaDialog, kosongkan, keadaanKosong, angka,
} from '../ui.js';

export async function kelasSiswa(wadah) {
  const daftar = h('div', { class: 'daftar' });
  const nama = h('input', { class: 'input', id: 'nama-kelas', maxlength: 60,
    placeholder: 'Contoh: VIII A', required: true });
  const galat = h('p', { class: 'pesan-galat', role: 'alert' });
  const kirim = h('button', { class: 'tombol', type: 'submit' }, 'Buat kelas');

  const form = h('form', { class: 'baris', novalidate: true },
    h('div', { class: 'medan' }, h('label', { for: 'nama-kelas' }, 'Nama kelas'), nama), kirim);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    galat.textContent = '';
    jalankan(kirim, async () => {
      try {
        const r = await api.post('/api/guru/kelas', { nama: nama.value });
        toast(`${r.pesan} Kode: ${r.kode}`, 'ok');
        nama.value = '';
        await muat();
      } catch (err) {
        galat.textContent = err.message;
      }
    });
  });

  async function muat() {
    const data = await api.get('/api/guru/kelas');
    kosongkan(daftar);
    if (!data.length) {
      daftar.append(keadaanKosong('🏫', 'Belum ada kelas', 'Buat kelas, lalu bagikan kodenya.'));
      return;
    }
    for (const k of data) {
      daftar.append(h('div', { class: 'item' },
        h('div', { class: 'item-info' }, h('strong', null, k.nama),
          h('span', { class: 'teks-kecil' }, `${k.jumlahSiswa} siswa`)),
        h('div', { class: 'baris' },
          h('span', { class: 'kode-kelas', title: 'Kode kelas' }, k.kode),
          h('button', { class: 'tombol tombol-sekunder tombol-kecil',
            onclick: () => salin(k.kode) }, 'Salin'),
          h('button', { class: 'tombol tombol-kecil',
            onclick: () => lihatSiswa(k, muat) }, 'Siswa'))));
    }
  }

  wadah.append(
    h('div', { class: 'kepala-halaman' }, h('div', null, h('h1', null, 'Kelas Siswa'),
      h('p', null, 'Bagikan kode kelas agar siswa bisa bergabung.'))),
    h('div', { class: 'tumpuk' },
      h('section', { class: 'kartu' }, h('h2', null, 'Buat kelas baru'), form, galat),
      h('section', { class: 'kartu' }, h('h2', null, 'Kelas yang kamu kelola'), daftar)));
  await muat();
}

async function salin(kode) {
  try {
    await navigator.clipboard.writeText(kode);
    toast('Kode disalin.', 'ok');
  } catch {
    toast(`Kode kelas: ${kode}`);
  }
}

async function lihatSiswa(k, muatUlang) {
  const isi = h('div', { class: 'daftar' });
  const dlg = bukaDialog(`Siswa ${k.nama}`, isi,
    [h('button', { class: 'tombol', onclick: () => dlg.close() }, 'Tutup')]);

  async function muat() {
    const data = await api.get(`/api/guru/kelas/${k.id}/siswa`);
    kosongkan(isi);
    if (!data.length) {
      isi.append(keadaanKosong('🫧', 'Belum ada siswa', `Bagikan kode ${k.kode}.`));
      return;
    }
    for (const s of data) {
      isi.append(h('div', { class: 'item' },
        h('div', { class: 'item-info' }, h('strong', null, s.nama),
          h('span', { class: 'teks-kecil' }, `@${s.username} · ${angka(s.poin)} poin`)),
        h('button', { class: 'tombol tombol-sekunder tombol-kecil', onclick: async () => {
          if (!await konfirmasi(`Keluarkan ${s.nama} dari kelas?`, 'Keluarkan', true)) return;
          await api.hapus(`/api/guru/kelas/${k.id}/siswa/${s.id}`);
          await muat();
          await muatUlang();
        } }, 'Keluarkan')));
    }
  }
  await muat();
}
