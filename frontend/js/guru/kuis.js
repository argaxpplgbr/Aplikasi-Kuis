// Buat kuis mingguan dari bank soal + kelola kuis (arsipkan / hapus)
import { api } from '../api.js';
import {
  h, toast, jalankan, konfirmasi, kosongkan, keadaanKosong, tanggalJam,
} from '../ui.js';

// Nilai awal input datetime-local = sekarang (zona waktu lokal)
function sekarangLokal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export async function buatKuis(wadah) {
  const [kelas, bank] = await Promise.all([
    api.get('/api/guru/kelas'), api.get('/api/guru/soal'),
  ]);

  const daftar = h('div', { class: 'daftar' });
  const galat = h('p', { class: 'pesan-galat', role: 'alert' });

  const judul = h('input', { class: 'input', id: 'k-judul', maxlength: 100,
    placeholder: 'Contoh: Kuis Minggu 3 · Looping' });
  const pilihKelas = h('select', { class: 'pilih', id: 'k-kelas' },
    kelas.map((k) => h('option', { value: k.id }, k.nama)));
  const jadwal = h('input', { class: 'input', id: 'k-jadwal', type: 'datetime-local',
    value: sekarangLokal() });
  const hitung = h('span', { class: 'lencana' }, '0 soal dipilih');

  const kotak = bank.soal.map((s) => ({
    s, cek: h('input', { type: 'checkbox', value: s.id, id: `p-${s.id}` }),
  }));
  const daftarSoal = h('div', { class: 'pilih-soal' }, kotak.map(({ s, cek }) =>
    h('label', { for: `p-${s.id}` }, cek, h('span', null,
      h('span', { class: 'lencana' }, s.kategori), ' ', s.pertanyaan))));
  daftarSoal.addEventListener('change', () => {
    hitung.textContent = `${kotak.filter((k) => k.cek.checked).length} soal dipilih`;
  });

  const kirim = h('button', { class: 'tombol', type: 'submit' }, 'Rilis kuis');
  const form = h('form', { novalidate: true },
    h('div', { class: 'baris-form' },
      h('div', { class: 'medan' }, h('label', { for: 'k-judul' }, 'Judul kuis'), judul),
      h('div', { class: 'medan' }, h('label', { for: 'k-kelas' }, 'Kelas'), pilihKelas),
      h('div', { class: 'medan' }, h('label', { for: 'k-jadwal' }, 'Jadwal tayang'), jadwal)),
    h('div', { class: 'baris baris-sebar' }, h('h3', null, 'Pilih soal dari bank'), hitung),
    daftarSoal, galat, kirim);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    galat.textContent = '';
    jalankan(kirim, async () => {
      try {
        const r = await api.post('/api/guru/kuis', {
          judul: judul.value,
          kelasId: Number(pilihKelas.value),
          jadwalTayang: new Date(jadwal.value).toISOString(),
          soalIds: kotak.filter((k) => k.cek.checked).map((k) => Number(k.cek.value)),
        });
        toast(r.pesan, 'ok');
        judul.value = '';
        kotak.forEach((k) => { k.cek.checked = false; });
        hitung.textContent = '0 soal dipilih';
        await muat();
      } catch (err) {
        galat.textContent = err.message;
      }
    });
  });

  async function muat() {
    const data = await api.get('/api/guru/kuis');
    kosongkan(daftar);
    if (!data.length) {
      daftar.append(keadaanKosong('📝', 'Belum ada kuis', 'Rilis kuis pertamamu di atas.'));
      return;
    }
    for (const k of data) {
      const arsip = Boolean(k.arsip);
      daftar.append(h('div', { class: 'item' },
        h('div', { class: 'item-info' }, h('strong', null, k.judul),
          h('span', { class: 'teks-kecil' },
            `${k.kelas} · ${k.jumlahSoal} soal · ${k.peserta} peserta · ${tanggalJam(k.jadwal)}`)),
        h('div', { class: 'baris' },
          h('span', { class: arsip ? 'lencana' : 'lencana lencana-hijau' },
            arsip ? 'Arsip' : 'Aktif'),
          h('button', { class: 'tombol tombol-sekunder tombol-kecil', onclick: async () => {
            const r = await api.patch(`/api/guru/kuis/${k.id}/arsip`, { diarsipkan: !arsip });
            toast(r.pesan, 'ok');
            await muat();
          } }, arsip ? 'Buka lagi' : 'Arsipkan'),
          h('button', { class: 'tombol tombol-sekunder tombol-kecil', onclick: async () => {
            if (!await konfirmasi(`Hapus kuis "${k.judul}" beserta hasilnya?`, 'Hapus', true)) return;
            toast((await api.hapus(`/api/guru/kuis/${k.id}`)).pesan, 'ok');
            await muat();
          } }, 'Hapus'))));
    }
  }

  const bisaBuat = kelas.length && bank.soal.length;
  wadah.append(
    h('div', { class: 'kepala-halaman' }, h('div', null, h('h1', null, 'Buat Kuis'),
      h('p', null, 'Rangkai soal jadi paket kuis, atur jadwal tayang, arsipkan untuk latihan.'))),
    h('div', { class: 'tumpuk' },
      h('section', { class: 'kartu' }, h('h2', null, 'Kuis baru'),
        bisaBuat ? form
          : keadaanKosong('🧩', 'Belum siap membuat kuis',
            'Buat minimal satu kelas dan satu soal terlebih dulu.')),
      h('section', { class: 'kartu' }, h('h2', null, 'Semua kuis'), daftar)));
  await muat();
}
