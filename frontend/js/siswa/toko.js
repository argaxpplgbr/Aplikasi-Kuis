// Toko skin: beli dengan poin, pilih skin aktif
import { api } from '../api.js';
import { segarkanProfil } from '../kerangka.js';
import { h, avatar, angka, toast, jalankan, kosongkan } from '../ui.js';

export async function toko(wadah) {
  const kisi = h('div', { class: 'kisi-toko' });

  async function muat() {
    const data = await api.get('/api/siswa/toko');
    kosongkan(kisi);
    for (const s of data) {
      const milik = Boolean(s.milik);
      const aktif = Boolean(s.aktif);
      const aksi = h('button', {
        class: 'tombol tombol-kecil' + (milik && !aktif ? ' tombol-sekunder' : ''),
        disabled: aktif,
      }, aktif ? 'Sedang dipakai' : milik ? 'Pakai skin' : `Beli · ${angka(s.harga)} poin`);

      aksi.addEventListener('click', () => jalankan(aksi, async () => {
        const jalur = milik ? 'pakai' : 'beli';
        const r = await api.post(`/api/siswa/toko/${s.id}/${jalur}`);
        toast(r.pesan, 'ok');
        await segarkanProfil();
        await muat();
      }));

      kisi.append(h('article', { class: 'kartu kartu-skin', 'data-aktif': String(aktif) },
        avatar(s, true),
        h('h3', null, s.nama),
        h('p', { class: 'teks-kecil' }, s.deskripsi),
        h('span', { class: milik ? 'lencana lencana-hijau' : 'lencana lencana-kuning' },
          milik ? 'Dimiliki' : `${angka(s.harga)} poin`),
        aksi));
    }
  }

  wadah.append(
    h('div', { class: 'kepala-halaman' }, h('div', null, h('h1', null, 'Toko Avatar'),
      h('p', null, 'Tukar poin kuis dengan skin untuk avatarmu.'))),
    kisi);
  await muat();
}
