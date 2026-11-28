const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Menu mobile
const menu = $('.menu'), nav = $('#nav');
menu.addEventListener('click', () => {
  const buka = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', buka);
  nav.classList.toggle('open', buka);
});
$$('#nav a').forEach((a) => a.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', 'false');
  nav.classList.remove('open');
}));

// Rumus poin sama dengan backend: 100 + bonus kecepatan sampai 50
const BATAS = 15;
const poin = (detik) => 100 + Math.round(50 * Math.max(0, 1 - detik / BATAS));

// Demo kuis
const SOAL = [
  { k: 'Console.WriteLine(2 + 3);', t: 'Apa yang ditampilkan kode ini?', o: ['23', '5', '2 + 3', 'Tidak ada output'], a: 1, e: 'Operator + menjumlahkan dua angka dulu, hasilnya 5.' },
  { k: 'for (int i = 0; i < 3; i++)\n{\n    Console.WriteLine(i);\n}', t: 'Berapa kali isi loop dijalankan?', o: ['2 kali', '3 kali', '4 kali', 'Tanpa henti'], a: 1, e: 'Nilai i adalah 0, 1, 2. Saat i = 3 syaratnya salah, loop berhenti.' },
  { k: 'string s = "C#";\nConsole.WriteLine(s.Length);', t: 'Berapa nilai yang dicetak?', o: ['1', '2', '3', 'Error'], a: 1, e: 'Length menghitung jumlah karakter: C dan #, jadi 2.' },
];
let no = 0, skor = 0, benar = 0, mulai = 0, tick = null, terkunci = false;

function tampil() {
  const s = SOAL[no];
  terkunci = false;
  $('#q-no').textContent = `Soal ${no + 1}/${SOAL.length}`;
  $('#q-skor').textContent = `${skor} poin`;
  $('#q-kode').textContent = s.k;
  $('#q-tanya').textContent = s.t;
  $('#q-info').textContent = 'Makin cepat menjawab, makin besar bonusnya.';
  const opsi = $('#q-opsi');
  opsi.replaceChildren(...s.o.map((teks, i) => {
    const b = document.createElement('button');
    const huruf = document.createElement('b');
    huruf.textContent = 'ABCD'[i];
    b.append(huruf, teks);
    b.addEventListener('click', () => jawab(i));
    return b;
  }));
  mulai = performance.now();
  clearInterval(tick);
  tick = setInterval(() => {
    const sisa = BATAS - (performance.now() - mulai) / 1000;
    $('.bar i').style.width = Math.max(0, sisa / BATAS * 100) + '%';
    $('.bar').classList.toggle('low', sisa < 5);
    if (sisa <= 0) jawab(-1);
  }, 100);
}

function jawab(pilihan) {
  if (terkunci) return;
  terkunci = true;
  clearInterval(tick);
  const s = SOAL[no], detik = (performance.now() - mulai) / 1000;
  const btn = $$('#q-opsi button');
  btn.forEach((b, i) => { b.disabled = true; if (i === s.a) b.classList.add('benar'); });
  let teks = 'Waktu habis, 0 poin. ';
  if (pilihan === s.a) { const p = poin(detik); skor += p; benar++; teks = `Benar, +${p} poin. `; }
  else if (pilihan >= 0) { btn[pilihan].classList.add('salah'); teks = 'Belum tepat, 0 poin. '; }
  $('#q-skor').textContent = `${skor} poin`;
  $('#q-info').textContent = teks + s.e;
  setTimeout(() => (++no < SOAL.length ? tampil() : akhir()), 2600);
}

function akhir() {
  $('#q-main').hidden = true;
  $('#q-akhir').hidden = false;
  $('#q-hasil').textContent = `${skor} poin`;
  $('#q-ket').textContent = `${benar} dari ${SOAL.length} soal benar. Ini hanya demo, poin tidak tersimpan. Di kelas, poinmu masuk ke papan peringkat.`;
}
$('#q-ulang').addEventListener('click', () => {
  no = 0; skor = 0; benar = 0;
  $('#q-akhir').hidden = true;
  $('#q-main').hidden = false;
  tampil();
});
tampil();

// Tab siswa / guru
$$('.tabs button').forEach((t) => t.addEventListener('click', () => {
  $$('.tabs button').forEach((b) => {
    const aktif = b === t;
    b.setAttribute('aria-selected', aktif);
    $('#' + b.getAttribute('aria-controls')).hidden = !aktif;
  });
}));

// Kalkulator poin + skin toko (harga dari database)
const SKIN = [['🤖', 'Robot Kode', 300], ['🐱', 'Kucing Kompilasi', 500], ['🚀', 'Roket Looping', 800], ['🥷', 'Ninja Debug', 1200], ['🐲', 'Naga Objek', 1500], ['👑', 'Mahkota Juara', 2500]];
$('#skins').replaceChildren(...SKIN.map(([e, n, h]) => {
  const d = document.createElement('div');
  d.className = 'skin';
  const em = document.createElement('span'); em.textContent = e;
  const tx = document.createElement('div'); tx.textContent = n;
  const sm = document.createElement('small'); sm.textContent = `${h} poin`;
  tx.append(sm); d.append(em, tx); d.dataset.harga = h;
  return d;
}));
function hitung() {
  const det = +$('#det').value, jml = +$('#jml').value, total = jml * poin(det);
  $('#o-det').textContent = `${det} detik`;
  $('#o-jml').textContent = `${jml} soal`;
  $('#o-poin').textContent = `${poin(det)} poin per soal`;
  $('#o-total').textContent = `${total} poin`;
  $$('.skin').forEach((s) => s.classList.toggle('buka', total >= +s.dataset.harga));
}
$$('#det,#jml').forEach((r) => r.addEventListener('input', hitung));
hitung();

// Alamat backend Arena Kuis (yang menyajikan halaman masuk/daftar).
// Lokal: http://localhost:5080  |  Produksi: ganti ke domain aplikasi,
// atau kosongkan ('') bila landing page disajikan dari server yang sama.
const URL_APLIKASI = 'http://localhost:5080';

if (URL_APLIKASI) {
  $$('a[href^="/index.html"]').forEach((link) => {
    link.href = URL_APLIKASI.replace(/\/$/, '') + link.getAttribute('href');
  });
}