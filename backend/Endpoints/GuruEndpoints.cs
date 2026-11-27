using System.Security.Claims;
using System.Security.Cryptography;
using ArenaKuis.Data;
using ArenaKuis.Http;
using ArenaKuis.Security;
using Dapper;
using MySqlConnector;

namespace ArenaKuis.Endpoints;

public record KelasReq(string? Nama);

public static class GuruEndpoints
{
    // Tanpa huruf mirip (0/O, 1/I) agar kode mudah dibaca siswa
    private const string Abjad = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public static void MapGuru(this IEndpointRouteBuilder app)
    {
        // Seluruh rute guru hanya bisa diakses role "guru"
        var g = app.MapGroup("/api/guru").RequireAuthorization("Guru");
        g.MapGet("/beranda", Beranda);
        g.MapGet("/kelas", DaftarKelas);
        g.MapPost("/kelas", BuatKelas);
        g.MapGet("/kelas/{kelasId:int}/siswa", SiswaKelas);
        g.MapDelete("/kelas/{kelasId:int}/siswa/{siswaId:int}", KeluarkanSiswa);
        g.MapSoal();
        g.MapKuisGuru();
        g.MapRekap();
    }

    // Cek kepemilikan kelas: dipakai semua endpoint guru yang menyentuh kelas
    public static Task<bool> PunyaKelas(MySqlConnection c, int kelasId, int guruId) =>
        c.ExecuteScalarAsync<bool>(
            "SELECT EXISTS(SELECT 1 FROM kelas WHERE id = @kelasId AND guru_id = @guruId)",
            new { kelasId, guruId });

    private static string BuatKode() =>
        string.Create(6, 0, (isi, _) =>
        {
            for (var i = 0; i < isi.Length; i++)
                isi[i] = Abjad[RandomNumberGenerator.GetInt32(Abjad.Length)];
        });

    // ---------- Beranda ----------
    private static async Task<IResult> Beranda(ClaimsPrincipal user, Db db)
    {
        var gid = user.Id();
        using var c = await db.BukaAsync();

        var nama = await c.ExecuteScalarAsync<string>(
            "SELECT nama FROM guru WHERE id = @gid", new { gid });

        var siswaAktif = await c.ExecuteScalarAsync<int>(
            @"SELECT COUNT(DISTINCT ks.siswa_id) FROM kelas_siswa ks
              JOIN kelas k ON k.id = ks.kelas_id WHERE k.guru_id = @gid", new { gid });

        var jumlahKelas = await c.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM kelas WHERE guru_id = @gid", new { gid });

        var kuisTayang = await c.ExecuteScalarAsync<int>(
            @"SELECT COUNT(*) FROM kuis k JOIN kelas kl ON kl.id = k.kelas_id
              WHERE kl.guru_id = @gid AND k.diarsipkan = 0 AND k.jadwal_tayang <= @now",
            new { gid, now = DateTime.UtcNow });

        var rata = await c.ExecuteScalarAsync<int>(
            @"SELECT COALESCE(ROUND(AVG(100 * p.jumlah_benar / q.n)), 0)
              FROM percobaan p
              JOIN kuis k ON k.id = p.kuis_id
              JOIN kelas kl ON kl.id = k.kelas_id
              JOIN (SELECT kuis_id, COUNT(*) AS n FROM kuis_soal GROUP BY kuis_id) q
                ON q.kuis_id = k.id
              WHERE kl.guru_id = @gid AND p.poin_sah = 1 AND p.selesai IS NOT NULL",
            new { gid });

        var aktivitas = await c.DaftarAsync(
            @"(SELECT 'kuis' AS jenis, CONCAT(s.nama, ' menyelesaikan ', k.judul) AS teks,
                      p.selesai AS waktu
               FROM percobaan p JOIN siswa s ON s.id = p.siswa_id
               JOIN kuis k ON k.id = p.kuis_id JOIN kelas kl ON kl.id = k.kelas_id
               WHERE kl.guru_id = @gid AND p.selesai IS NOT NULL AND p.poin_sah = 1)
              UNION ALL
              (SELECT 'gabung', CONCAT(s.nama, ' bergabung ke ', kl.nama), ks.bergabung_pada
               FROM kelas_siswa ks JOIN siswa s ON s.id = ks.siswa_id
               JOIN kelas kl ON kl.id = ks.kelas_id WHERE kl.guru_id = @gid)
              ORDER BY waktu DESC LIMIT 6", new { gid });

        var kelas = await c.DaftarAsync(
            @"SELECT k.id, k.nama, k.kode,
                (SELECT COUNT(*) FROM kelas_siswa x WHERE x.kelas_id = k.id) AS jumlahSiswa
              FROM kelas k WHERE k.guru_id = @gid ORDER BY k.dibuat_pada DESC LIMIT 5",
            new { gid });

        return Results.Ok(new
        {
            nama, siswaAktif, jumlahKelas, kuisTayang, rataNilai = rata, aktivitas, kelas,
        });
    }

    // ---------- Kelas ----------
    private static async Task<IResult> DaftarKelas(ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var data = await c.DaftarAsync(
            @"SELECT k.id, k.nama, k.kode,
                (SELECT COUNT(*) FROM kelas_siswa x WHERE x.kelas_id = k.id) AS jumlahSiswa
              FROM kelas k WHERE k.guru_id = @gid ORDER BY k.dibuat_pada DESC",
            new { gid = user.Id() });
        return Results.Ok(data);
    }

    private static async Task<IResult> BuatKelas(KelasReq r, ClaimsPrincipal user, Db db)
    {
        var galat = Validasi.Teks(r.Nama, "Nama kelas", 2, 60);
        if (galat is not null) return Respon.Salah(galat);

        using var c = await db.BukaAsync();
        // Kode acak 6 karakter; ulangi bila kebetulan bentrok
        for (var i = 0; i < 5; i++)
        {
            var kode = BuatKode();
            try
            {
                await c.ExecuteAsync(
                    "INSERT INTO kelas (guru_id, nama, kode) VALUES (@gid, @nama, @kode)",
                    new { gid = user.Id(), nama = r.Nama!.Trim(), kode });
                return Results.Ok(new { pesan = "Kelas dibuat.", kode });
            }
            catch (MySqlException e) when (e.ErrorCode == MySqlErrorCode.DuplicateKeyEntry) { }
        }
        return Respon.Bentrok("Gagal membuat kode unik. Coba lagi.");
    }

    private static async Task<IResult> SiswaKelas(int kelasId, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        if (!await PunyaKelas(c, kelasId, user.Id()))
            return Respon.TidakAda("Kelas tidak ditemukan.");

        var data = await c.DaftarAsync(
            @"SELECT s.id, s.nama, s.username, s.point AS poin, ks.bergabung_pada AS bergabung
              FROM kelas_siswa ks JOIN siswa s ON s.id = ks.siswa_id
              WHERE ks.kelas_id = @kelasId ORDER BY s.nama", new { kelasId });
        return Results.Ok(data);
    }

    private static async Task<IResult> KeluarkanSiswa(
        int kelasId, int siswaId, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        if (!await PunyaKelas(c, kelasId, user.Id()))
            return Respon.TidakAda("Kelas tidak ditemukan.");

        await c.ExecuteAsync(
            "DELETE FROM kelas_siswa WHERE kelas_id = @kelasId AND siswa_id = @siswaId",
            new { kelasId, siswaId });
        return Results.Ok(new { pesan = "Siswa dikeluarkan dari kelas." });
    }
}
