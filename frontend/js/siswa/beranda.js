// Beranda siswa: ringkasan poin, kuis pilihan, dan perkembangan
import { api } from '../api.js';
import { h, namaDepan, angka, tanggalJam, keadaanKosong } from '../ui.js';

export async function beranda(wadah) {
  const d = await api.get('/api/siswa/beranda');
  const kp = d.kuisPilihan;

  const hero = kp
    ? h('div', { class: 'hero' },
      h('div', { class: 'hero-isi' },
        h('span', { class: 'label-kecil' }, 'Kuis pilihan minggu ini'),
        h('h2', null, kp.judul),
        h('p', { class: 'teks-kecil' },
          `${kp.jumlahSoal} pertanyaan · batas ${Math.ceil(kp.totalDetik / 60)} menit · +${kp.jumlahSoal * 150} poin`),
        h('div', { class: 'baris' },
          h('a', { class: 'tombol', href: `#main/${kp.id}` }, 'Mulai kuis sekarang'),
          h('a', { class: 'tombol tombol-sekunder', href: '#kelas' }, 'Gabung kelas'))),
      h('div', { class: 'hero-gambar', 'aria-hidden': 'true' }, '{#}'))
    : h('div', { class: 'hero' },
      keadaanKosong('🎉', 'Tidak ada kuis baru saat ini',
        d.kelas ? 'Kamu sudah mengerjakan semuanya. Coba latihan di menu Kuis.'
          : 'Gabung ke kelas dengan kode dari gurumu untuk mulai.'));

  const stat = (ikonTeks, nilai, label) => h('div', { class: 'kartu statistik' },
    h('span', { class: 'ikon-bulat', 'aria-hidden': 'true' }, ikonTeks),
    h('span', { class: 'angka-besar' }, nilai),
    h('span', { class: 'teks-kecil' }, label));

  wadah.append(
    h('div', { class: 'kepala-halaman' },
      h('div', null,
        h('span', { class: 'label-kecil' }, 'Ruang siswa'),
        h('h1', null, `Hai, ${namaDepan(d.profil.nama)}! 👋`),
        h('p', null, 'Siap memperkuat pengetahuan C# hari ini? Ayo lanjut belajar.'))),
    h('div', { class: 'strip-kelas' },
      h('div', null,
        h('strong', null, d.kelas ? `Kelas yang sedang diikuti: ${d.kelas.nama}` : 'Kamu belum bergabung ke kelas'),
        h('p', { class: 'teks-kecil' }, d.kelas ? 'Kuis terbaru dari gurumu muncul di sini.' : 'Minta kode kelas ke gurumu.')),
      h('a', { class: 'tombol tombol-sekunder tombol-kecil', href: '#kelas' },
        d.kelas ? 'Lihat kelas' : 'Gabung kelas')),
    h('div', { class: 'tumpuk' },
      hero,
      h('div', { class: 'kisi kisi-3' },
        stat('✦', angka(d.profil.poin), 'Poin terkumpul'),
        stat('📝', d.kuisSelesai, 'Kuis selesai'),
        stat('🏆', d.kelas ? `#${d.peringkat}` : '-', 'Peringkat kelas')),
      h('div', { class: 'kisi kisi-2' },
        h('section', { class: 'kartu' },
          h('div', { class: 'baris baris-sebar' }, h('h2', null, 'Kuis berikutnya'),
            h('span', { class: 'lencana' }, d.kuisBerikutnya ? 'Terjadwal' : 'Belum ada')),
          d.kuisBerikutnya
            ? h('div', { class: 'daftar' },
              h('p', null, h('strong', null, d.kuisBerikutnya.judul)),
              h('p', { class: 'teks-kecil' }, `Tayang ${tanggalJam(d.kuisBerikutnya.jadwal)} · ${d.kuisBerikutnya.kelas}`))
            : h('p', { class: 'teks-kecil' }, 'Gurumu belum menjadwalkan kuis baru.')),
        h('section', { class: 'kartu' },
          h('h2', null, 'Terus bertumbuh'),
          h('p', { class: 'teks-kecil' },
            `Kamu menyelesaikan ${d.progres}% kuis yang sudah tayang. Akurasi jawabanmu ${d.akurasi}%.`),
          progres(d.progres)))));
}

function progres(persen) {
  const isi = h('span');
  isi.style.width = `${persen}%`; // lewat CSSOM, aman dari CSP
  return h('div', { class: 'progres', role: 'progressbar', 'aria-valuenow': persen,
    'aria-valuemin': 0, 'aria-valuemax': 100 }, isi);
}
