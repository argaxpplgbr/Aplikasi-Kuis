// Arena kuis ala Kahoot: timer per soal, umpan balik instan, hasil akhir
import { api } from '../api.js';
import { segarkanProfil } from '../kerangka.js';
import { h, kosongkan, angka } from '../ui.js';

const HURUF = ['a', 'b', 'c', 'd'];

export async function arena(wadah, kuisId) {
  const { percobaanId } = await api.post(`/api/siswa/kuis/${kuisId}/mulai`);
  const dasar = `/api/siswa/percobaan/${percobaanId}`;

  // Ambil soal satu per satu sampai server menyatakan selesai
  for (;;) {
    const soal = await api.post(`${dasar}/soal`);
    if (soal.selesai) break;
    await tampilSoal(wadah, soal, dasar);
  }

  const hasil = await api.post(`${dasar}/selesai`);
  await segarkanProfil();
  tampilHasil(wadah, hasil);
}

// Mengembalikan Promise yang selesai saat siswa menekan "Lanjut"
function tampilSoal(wadah, soal, dasar) {
  return new Promise((lanjut) => {
    const waktu = h('span', { class: 'waktu', role: 'timer' });
    const bar = h('span');
    const progres = h('div', { class: 'progres' }, bar);
    const umpan = h('div', { class: 'umpan-balik', 'aria-live': 'polite', hidden: true });
    const tombolLanjut = h('button', { class: 'tombol', hidden: true }, 'Lanjut');
    const adaKode = /[;{}()=]/.test(soal.pertanyaan);

    let sudah = false;
    const akhir = performance.now() + soal.sisaDetik * 1000;
    const timer = setInterval(() => {
      if (!waktu.isConnected) return clearInterval(timer);
      const sisa = Math.max(0, (akhir - performance.now()) / 1000);
      waktu.textContent = Math.ceil(sisa);
      waktu.dataset.genting = String(sisa <= 5);
      bar.style.width = `${(sisa / soal.batasDetik) * 100}%`;
      if (sisa <= 0) kirim(null); // waktu habis
    }, 100);

    const tombolOpsi = HURUF.map((hrf) => h('button', {
      class: 'opsi', type: 'button', 'data-huruf': hrf, onclick: () => kirim(hrf),
    }, h('span', { class: 'huruf' }, hrf.toUpperCase()), soal.opsi[hrf]));

    async function kirim(pilihan) {
      if (sudah) return;
      sudah = true;
      clearInterval(timer);
      tombolOpsi.forEach((t) => { t.disabled = true; });
      try {
        const r = await api.post(`${dasar}/jawab`, { pilihan });
        tombolOpsi.forEach((t) => {
          if (t.dataset.huruf === r.jawabanBenar) t.dataset.status = 'benar';
          else if (t.dataset.huruf === r.pilihan) t.dataset.status = 'salah';
        });
        umpan.hidden = false;
        umpan.dataset.hasil = r.benar ? 'benar' : 'salah';
        umpan.textContent = r.benar ? `Benar! +${r.poin} poin ⚡`
          : pilihan ? 'Belum tepat. Lihat jawaban yang benar di atas.' : 'Waktu habis!';
        tombolLanjut.hidden = false;
        tombolLanjut.textContent = soal.nomor === soal.total ? 'Lihat hasil' : 'Soal berikutnya';
        tombolLanjut.focus();
      } catch (err) {
        umpan.hidden = false;
        umpan.dataset.hasil = 'salah';
        umpan.textContent = err.message;
        tombolLanjut.hidden = false;
      }
    }
    tombolLanjut.addEventListener('click', () => lanjut());

    kosongkan(wadah).append(h('div', { class: 'arena' },
      h('div', { class: 'arena-atas' },
        h('span', { class: 'lencana' }, `Soal ${soal.nomor} dari ${soal.total}`),
        h('span', { class: 'lencana lencana-kuning' }, soal.kategori),
        waktu),
      progres,
      h('div', { class: 'kartu' }, h('p', { class: 'soal-teks' + (adaKode ? ' kode' : '') }, soal.pertanyaan)),
      h('div', { class: 'opsi-kuis' }, tombolOpsi),
      umpan,
      h('div', { class: 'baris' }, tombolLanjut)));
  });
}

function tampilHasil(wadah, hasil) {
  const r = hasil.ringkasan;
  const akurasi = r.total ? Math.round((r.benar * 100) / r.total) : 0;
  const pesanPoin = r.sah
    ? `+${angka(r.poinDidapat)} poin masuk ke akunmu`
    : 'Mode latihan: tidak ada poin tambahan';

  kosongkan(wadah).append(h('div', { class: 'arena' },
    h('section', { class: 'kartu hasil-skor' },
      h('span', { class: 'label-kecil' }, 'Hasil kuis'),
      h('span', { class: 'angka-besar' }, `${akurasi}%`),
      h('p', null, `${r.benar} dari ${r.total} jawaban benar`),
      h('span', { class: r.sah ? 'lencana lencana-kuning' : 'lencana' }, pesanPoin),
      h('p', { class: 'teks-kecil' }, `Total poinmu sekarang: ${angka(r.poinTotal)}`)),
    h('section', { class: 'kartu' },
      h('h2', null, 'Rincian jawaban'),
      h('div', { class: 'rincian' }, hasil.rincian.map((b, i) => h('div', { class: 'rincian-baris' },
        h('span', { class: b.benar ? 'lencana lencana-hijau' : 'lencana lencana-merah' },
          b.benar ? 'Benar' : 'Salah'),
        h('span', null, `${i + 1}. ${b.pertanyaan}`))))),
    h('div', { class: 'baris' },
      h('a', { class: 'tombol', href: '#peringkat' }, 'Lihat peringkat'),
      h('a', { class: 'tombol tombol-sekunder', href: '#kuis' }, 'Kembali ke kuis'))));
}
