// Pembungkus fetch: cookie sesi + header anti-CSRF + pesan galat yang jelas
export class GalatApi extends Error {
  constructor(pesan, status) {
    super(pesan);
    this.status = status;
  }
}

async function panggil(metode, url, badan) {
  const opsi = {
    method: metode,
    credentials: 'same-origin',
    headers: { 'X-Permintaan': 'arena' }, // wajib untuk POST/PUT/PATCH/DELETE
  };
  if (badan !== undefined) {
    opsi.headers['Content-Type'] = 'application/json';
    opsi.body = JSON.stringify(badan);
  }

  const res = await fetch(url, opsi);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const bawaan = res.status === 429
      ? 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
      : 'Terjadi kesalahan. Coba lagi.';
    throw new GalatApi(data?.pesan ?? bawaan, res.status);
  }
  return data;
}

export const api = {
  get: (url) => panggil('GET', url),
  post: (url, badan = {}) => panggil('POST', url, badan),
  put: (url, badan) => panggil('PUT', url, badan),
  patch: (url, badan) => panggil('PATCH', url, badan),
  hapus: (url) => panggil('DELETE', url),
};
