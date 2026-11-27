// Beranda guru: ringkasan angka, aktivitas terbaru, kelas saya
import { api } from '../api.js';
import { h, angka, tanggalJam, keadaanKosong } from '../ui.js';

function sapaanWaktu() {
  const jam = new Date().getHours();
  if (jam < 11) return 'pagi';
  if (jam < 15) return 'siang';
  if (jam < 18) return 'sore';
  return 'malam';
}

export async function beranda(wadah) {
  const d = await api.get('/api/guru/beranda');

  const stat = (ikon, nilai, label) => h('div', { class: 'kartu statistik' },
    h('span', { class: 'ikon-bulat', 'aria-hidden': 'true' }, ikon),
    h('span', { class: 'angka-besar' }, angka(nilai)),
    h('span', { class: 'teks-kecil' }, label));

  const aktivitas = d.aktivitas.length
    ? h('div', { class: 'daftar' }, d.aktivitas.map((a) => h('div', { class: 'item' },
      h('div', { class: 'item-info' }, h('span', null, a.teks),
        h('span', { class: 'teks-kecil' }, tanggalJam(a.waktu))))))
    : keadaanKosong('🫧', 'Belum ada aktivitas', 'Aktivitas siswa akan muncul di sini.');

  const kelas = d.kelas.length
    ? h('div', { class: 'daftar' }, d.kelas.map((k) => h('div', { class: 'item' },
      h('div', { class: 'item-info' }, h('strong', null, k.nama),
        h('span', { class: 'teks-kecil' }, `${k.jumlahSiswa} siswa`)),
      h('span', { class: 'lencana lencana-hijau' }, 'Aktif'))))
    : keadaanKosong('🏫', 'Belum ada kelas', 'Buat kelas pertamamu di menu Kelas Siswa.');

  wadah.append(
    h('div', { class: 'kepala-halaman' },
      h('div', null,
        h('span', { class: 'label-kecil' }, 'Ruang guru'),
        h('h1', null, `Selamat ${sapaanWaktu()}, ${d.nama} 👋`),
        h('p', null, 'Pantau perkembangan kelas dan rangkum pengajaran terbarumu.')),
      h('a', { class: 'tombol', href: '#buat-kuis' }, '+ Buat Kuis')),
    h('div', { class: 'tumpuk' },
      h('div', { class: 'kisi kisi-3' },
        stat('👥', d.siswaAktif, 'Siswa aktif'),
        stat('🏫', d.jumlahKelas, 'Kelas dikelola'),
        stat('📝', d.kuisTayang, 'Kuis tayang'),
        stat('📊', d.rataNilai, 'Rata-rata nilai')),
      h('div', { class: 'kisi kisi-2' },
        h('section', { class: 'kartu' }, h('h2', null, 'Aktivitas terbaru'), aktivitas,
          h('div', { class: 'baris' }, h('a', { class: 'tombol tombol-sekunder tombol-kecil', href: '#nilai' },
            'Lihat nilai & analitik'))),
        h('section', { class: 'kartu' }, h('h2', null, 'Kelas saya'), kelas))));
}
