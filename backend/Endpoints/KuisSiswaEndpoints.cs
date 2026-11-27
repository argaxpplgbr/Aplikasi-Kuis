using System.Security.Claims;
using ArenaKuis.Data;
using ArenaKuis.Http;
using Dapper;
using MySqlConnector;

namespace ArenaKuis.Endpoints;

public record JawabReq(string? Pilihan);

// Alur kuis: mulai -> (soal -> jawab) berulang -> selesai
// Waktu dan nilai dihitung di server, sehingga tidak bisa dicurangi dari browser
public static class KuisSiswaEndpoints
{
    private const int PoinDasar = 100;
    private const int PoinBonusMaks = 50;
    private const double ToleransiDetik = 2; // jeda jaringan

    private sealed class PercobaanRow
    {
        public long Id { get; set; }
        public int KuisId { get; set; }
        public int? SoalSekarangId { get; set; }
        public DateTime? SoalMulai { get; set; }
        public bool PoinSah { get; set; }
        public DateTime? Selesai { get; set; }
    }

    private sealed class SoalRow
    {
        public int Id { get; set; }
        public string Kategori { get; set; } = "";
        public string Pertanyaan { get; set; } = "";
        public string A { get; set; } = "";
        public string B { get; set; } = "";
        public string C { get; set; } = "";
        public string D { get; set; } = "";
        public int BatasDetik { get; set; }
    }

    private sealed class KunciRow
    {
        public string Benar { get; set; } = "";
        public int Batas { get; set; }
    }

    public static void MapKuisSiswa(this RouteGroupBuilder g)
    {
        g.MapGet("/kuis", Daftar);
        g.MapPost("/kuis/{kuisId:int}/mulai", Mulai);
        g.MapPost("/percobaan/{id:long}/soal", AmbilSoal);
        g.MapPost("/percobaan/{id:long}/jawab", Jawab);
        g.MapPost("/percobaan/{id:long}/selesai", Selesai);
    }

    private static Task<PercobaanRow?> Ambil(MySqlConnection c, long id, int sid, MySqlTransaction? tx = null) =>
        c.QueryFirstOrDefaultAsync<PercobaanRow>(
            @"SELECT id, kuis_id AS KuisId, soal_sekarang_id AS SoalSekarangId,
                     soal_mulai AS SoalMulai, poin_sah AS PoinSah, selesai AS Selesai
              FROM percobaan WHERE id = @id AND siswa_id = @sid",
            new { id, sid }, tx);

    // ---------- Daftar kuis dari kelas yang diikuti ----------
    private static async Task<IResult> Daftar(ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var data = await c.DaftarAsync(
            @"SELECT k.id, k.judul, kl.nama AS kelas, k.jadwal_tayang AS jadwal,
                k.diarsipkan AS arsip, (k.jadwal_tayang <= @now) AS tayang,
                (SELECT COUNT(*) FROM kuis_soal x WHERE x.kuis_id = k.id) AS jumlahSoal,
                EXISTS(SELECT 1 FROM percobaan p WHERE p.kuis_id = k.id
                  AND p.siswa_id = @sid AND p.selesai IS NOT NULL) AS sudah
              FROM kuis k
              JOIN kelas kl ON kl.id = k.kelas_id
              JOIN kelas_siswa ks ON ks.kelas_id = k.kelas_id AND ks.siswa_id = @sid
              ORDER BY k.jadwal_tayang DESC",
            new { sid = user.Id(), now = DateTime.UtcNow });
        return Results.Ok(data);
    }

    // ---------- Mulai (atau lanjutkan) ----------
    private static async Task<IResult> Mulai(int kuisId, ClaimsPrincipal user, Db db)
    {
        var sid = user.Id();
        using var c = await db.BukaAsync();

        var arsip = await c.ExecuteScalarAsync<bool?>(
            @"SELECT k.diarsipkan FROM kuis k
              JOIN kelas_siswa ks ON ks.kelas_id = k.kelas_id AND ks.siswa_id = @sid
              WHERE k.id = @kuisId AND k.jadwal_tayang <= @now",
            new { sid, kuisId, now = DateTime.UtcNow });
        if (arsip is null) return Respon.TidakAda("Kuis belum tersedia untukmu.");

        var jumlah = await c.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM kuis_soal WHERE kuis_id = @kuisId", new { kuisId });
        if (jumlah == 0) return Respon.Salah("Kuis ini belum punya soal.");

        // Ada percobaan yang belum selesai? Lanjutkan saja
        var lama = await c.ExecuteScalarAsync<long?>(
            @"SELECT id FROM percobaan WHERE kuis_id = @kuisId AND siswa_id = @sid
              AND selesai IS NULL ORDER BY id DESC LIMIT 1", new { kuisId, sid });
        if (lama is not null) return Results.Ok(new { percobaanId = lama, lanjut = true });

        // Poin hanya untuk percobaan resmi pertama pada kuis yang belum diarsipkan
        var pernah = await c.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM percobaan WHERE kuis_id = @kuisId AND siswa_id = @sid AND poin_sah = 1",
            new { kuisId, sid });
        var sah = !arsip.Value && pernah == 0;

        var baru = await c.ExecuteScalarAsync<long>(
            @"INSERT INTO percobaan (kuis_id, siswa_id, poin_sah, mulai)
              VALUES (@kuisId, @sid, @sah, @now); SELECT LAST_INSERT_ID();",
            new { kuisId, sid, sah, now = DateTime.UtcNow });
        return Results.Ok(new { percobaanId = baru, lanjut = false });
    }

    // ---------- Ambil soal berikutnya (tanpa kunci jawaban) ----------
    private static async Task<IResult> AmbilSoal(long id, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var p = await Ambil(c, id, user.Id());
        if (p is null) return Respon.TidakAda("Percobaan tidak ditemukan.");
        if (p.Selesai is not null) return Results.Ok(new { selesai = true });

        var terjawab = await c.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM jawaban WHERE percobaan_id = @id", new { id });
        var total = await c.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM kuis_soal WHERE kuis_id = @kuis", new { kuis = p.KuisId });

        var s = await c.QueryFirstOrDefaultAsync<SoalRow>(
            @"SELECT s.id, s.kategori, s.pertanyaan, s.opsi_a AS A, s.opsi_b AS B,
                     s.opsi_c AS C, s.opsi_d AS D, s.batas_detik AS BatasDetik
              FROM kuis_soal ks JOIN soal s ON s.id = ks.soal_id
              WHERE ks.kuis_id = @kuis ORDER BY ks.urutan LIMIT 1 OFFSET @terjawab",
            new { kuis = p.KuisId, terjawab });
        if (s is null) return Results.Ok(new { selesai = true });

        // Muat ulang halaman tidak mengulang timer: waktu mulai dipertahankan
        var sekarang = DateTime.UtcNow;
        var mulai = sekarang;
        if (p.SoalSekarangId == s.Id && p.SoalMulai is not null)
            mulai = p.SoalMulai.Value;
        else
            await c.ExecuteAsync(
                "UPDATE percobaan SET soal_sekarang_id = @sId, soal_mulai = @sekarang WHERE id = @id",
                new { sId = s.Id, sekarang, id });

        var sisa = Math.Max(0, s.BatasDetik - (sekarang - mulai).TotalSeconds);
        return Results.Ok(new
        {
            selesai = false,
            nomor = terjawab + 1,
            total,
            id = s.Id,
            kategori = s.Kategori,
            pertanyaan = s.Pertanyaan,
            opsi = new { a = s.A, b = s.B, c = s.C, d = s.D },
            batasDetik = s.BatasDetik,
            sisaDetik = Math.Round(sisa, 2),
        });
    }

    // ---------- Jawab ----------
    private static async Task<IResult> Jawab(long id, JawabReq r, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var p = await Ambil(c, id, user.Id());
        if (p is null) return Respon.TidakAda("Percobaan tidak ditemukan.");
        if (p.Selesai is not null) return Respon.Bentrok("Kuis ini sudah selesai.");
        if (p.SoalSekarangId is null || p.SoalMulai is null)
            return Respon.Salah("Ambil soal terlebih dulu.");

        var kunci = await c.QueryFirstAsync<KunciRow>(
            "SELECT jawaban_benar AS Benar, batas_detik AS Batas FROM soal WHERE id = @sId",
            new { sId = p.SoalSekarangId });

        var pilihan = (r.Pilihan ?? "").Trim().ToLowerInvariant();
        if (pilihan is not ("a" or "b" or "c" or "d")) pilihan = "";

        // Lewat batas waktu = dianggap tidak menjawab
        var lama = (DateTime.UtcNow - p.SoalMulai.Value).TotalSeconds;
        if (lama > kunci.Batas + ToleransiDetik) pilihan = "";

        var benar = pilihan == kunci.Benar;
        var poin = 0;
        if (benar)
        {
            var sisaRasio = Math.Max(0, 1 - lama / kunci.Batas);
            poin = PoinDasar + (int)Math.Round(PoinBonusMaks * sisaRasio);
        }

        await using var tx = await c.BeginTransactionAsync();
        try
        {
            await c.ExecuteAsync(
                @"INSERT INTO jawaban (percobaan_id, soal_id, pilihan, benar, poin, waktu_ms)
                  VALUES (@id, @sId, @pilihan, @benar, @poin, @ms)",
                new
                {
                    id, sId = p.SoalSekarangId, benar, poin,
                    pilihan = pilihan == "" ? null : pilihan,
                    ms = (int)(lama * 1000),
                }, tx);
            await c.ExecuteAsync(
                @"UPDATE percobaan SET skor = skor + @poin, jumlah_benar = jumlah_benar + @b
                  WHERE id = @id", new { poin, b = benar ? 1 : 0, id }, tx);
            await tx.CommitAsync();
        }
        catch (MySqlException e) when (e.ErrorCode == MySqlErrorCode.DuplicateKeyEntry)
        {
            return Respon.Bentrok("Soal ini sudah dijawab.");
        }

        return Results.Ok(new
        {
            benar, poin, jawabanBenar = kunci.Benar,
            pilihan = pilihan == "" ? null : pilihan,
        });
    }

    // ---------- Selesai: kunci hasil, tambahkan poin ----------
    private static async Task<IResult> Selesai(long id, ClaimsPrincipal user, Db db)
    {
        var sid = user.Id();
        using var c = await db.BukaAsync();
        var p = await Ambil(c, id, sid);
        if (p is null) return Respon.TidakAda("Percobaan tidak ditemukan.");

        if (p.Selesai is null)
        {
            var total = await c.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM kuis_soal WHERE kuis_id = @kuis", new { kuis = p.KuisId });
            var terjawab = await c.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM jawaban WHERE percobaan_id = @id", new { id });
            if (terjawab < total) return Respon.Bentrok("Masih ada soal yang belum dijawab.");

            await using var tx = await c.BeginTransactionAsync();
            // Kunci baris siswa agar penambahan poin berjalan satu per satu
            await c.ExecuteAsync("SELECT id FROM siswa WHERE id = @sid FOR UPDATE", new { sid }, tx);

            var sah = p.PoinSah && await c.ExecuteScalarAsync<int>(
                @"SELECT COUNT(*) FROM percobaan WHERE kuis_id = @kuis AND siswa_id = @sid
                  AND poin_sah = 1 AND selesai IS NOT NULL AND id <> @id",
                new { kuis = p.KuisId, sid, id }, tx) == 0;

            await c.ExecuteAsync(
                @"UPDATE percobaan SET selesai = @now, poin_sah = @sah,
                    poin_diberikan = IF(@sah, skor, 0) WHERE id = @id",
                new { now = DateTime.UtcNow, sah, id }, tx);
            await c.ExecuteAsync(
                @"UPDATE siswa SET point = point +
                    (SELECT poin_diberikan FROM percobaan WHERE id = @id) WHERE id = @sid",
                new { id, sid }, tx);
            await tx.CommitAsync();
        }

        return Results.Ok(await Hasil(c, id, sid));
    }

    private static async Task<object> Hasil(MySqlConnection c, long id, int sid)
    {
        var ringkas = await c.SatuAsync(
            @"SELECT p.skor, p.jumlah_benar AS benar, p.poin_sah AS sah,
                p.poin_diberikan AS poinDidapat, p.kuis_id AS kuisId,
                (SELECT COUNT(*) FROM kuis_soal x WHERE x.kuis_id = p.kuis_id) AS total,
                (SELECT point FROM siswa WHERE id = @sid) AS poinTotal
              FROM percobaan p WHERE p.id = @id", new { id, sid });

        var rincian = await c.DaftarAsync(
            @"SELECT s.pertanyaan, j.pilihan, s.jawaban_benar AS jawabanBenar, j.benar, j.poin
              FROM jawaban j JOIN soal s ON s.id = j.soal_id
              JOIN percobaan p ON p.id = j.percobaan_id
              JOIN kuis_soal ks ON ks.kuis_id = p.kuis_id AND ks.soal_id = s.id
              WHERE j.percobaan_id = @id ORDER BY ks.urutan", new { id });

        return new { ringkasan = ringkas, rincian };
    }
}
