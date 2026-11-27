// Kelas saya: gabung dengan kode, lihat anggota, keluar kelas
import { api } from '../api.js';
import { segarkanProfil } from '../kerangka.js';
import {
  h, avatar, toast, jalankan, konfirmasi, bukaDialog, kosongkan, keadaanKosong,
} from '../ui.js';

export async function kelas(wadah) {
  const daftar = h('div', { class: 'daftar' });
  const galat = h('p', { class: 'pesan-galat', role: 'alert' });
  const input = h('input', { class: 'input', id: 'kode', maxlength: 6,
    placeholder: 'Contoh: K7M2QX', autocomplete: 'off' });
  const kirim = h('button', { class: 'tombol', type: 'submit' }, 'Gabung');

  const form = h('form', { class: 'baris', novalidate: true },
    h('div', { class: 'medan' }, h('label', { for: 'kode' }, 'Kode kelas'), input),
    kirim);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    galat.textContent = '';
    jalankan(kirim, async () => {
      try {
        const r = await api.post('/api/siswa/kelas/gabung', { kode: input.value });
        toast(r.pesan, 'ok');
        input.value = '';
        await segarkanProfil();
        await muat();
      } catch (err) {
        galat.textContent = err.message;
      }
    });
  });

  async function muat() {
    const data = await api.get('/api/siswa/kelas');
    kosongkan(daftar);
    if (!data.length) {
      daftar.append(keadaanKosong('🫧', 'Belum ada kelas', 'Masukkan kode dari gurumu di atas.'));
      return;
    }
    for (const k of data) {
      daftar.append(h('div', { class: 'item' },
        h('div', { class: 'item-info' }, h('strong', null, k.nama),
          h('span', { class: 'teks-kecil' }, `Guru: ${k.guru} · ${k.jumlahSiswa} siswa`)),
        h('div', { class: 'baris' },
          h('button', { class: 'tombol tombol-sekunder tombol-kecil',
            onclick: () => lihatAnggota(k) }, 'Anggota'),
          h('button', { class: 'tombol tombol-sekunder tombol-kecil',
            onclick: () => keluar(k, muat) }, 'Keluar'))));
    }
  }

  wadah.append(
    h('div', { class: 'kepala-halaman' }, h('div', null, h('h1', null, 'Kelas Saya'),
      h('p', null, 'Gabung ke kelas dengan kode dari gurumu.'))),
    h('div', { class: 'tumpuk' },
      h('section', { class: 'kartu' }, h('h2', null, 'Gabung kelas'), form, galat),
      h('section', { class: 'kartu' }, h('h2', null, 'Kelas yang kuikuti'), daftar)));
  await muat();
}

async function lihatAnggota(k) {
  const anggota = await api.get(`/api/siswa/kelas/${k.id}/anggota`).catch((e) => {
    toast(e.message, 'galat');
    return null;
  });
  if (!anggota) return;
  const dlg = bukaDialog(`Anggota ${k.nama}`,
    h('div', { class: 'daftar' }, anggota.map((a) => h('div', { class: 'item' },
      h('div', { class: 'baris' }, avatar(a), h('strong', null, a.nama)),
      a.saya ? h('span', { class: 'lencana' }, 'Kamu') : null))),
    [h('button', { class: 'tombol', onclick: () => dlg.close() }, 'Tutup')]);
}

async function keluar(k, muat) {
  if (!await konfirmasi(`Keluar dari kelas ${k.nama}?`, 'Keluar kelas', true)) return;
  try {
    toast((await api.hapus(`/api/siswa/kelas/${k.id}`)).pesan, 'ok');
    await segarkanProfil();
    await muat();
  } catch (err) {
    toast(err.message, 'galat');
  }
}
