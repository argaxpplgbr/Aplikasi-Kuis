using System.Security.Claims;
using ArenaKuis.Data;
using ArenaKuis.Http;
using ArenaKuis.Security;
using Dapper;

namespace ArenaKuis.Endpoints;

public record KuisReq(string? Judul, int KelasId, DateTime? JadwalTayang, List<int>? SoalIds);
public record ArsipReq(bool Diarsipkan);

// Kuis mingguan: rangkai paket dari bank soal, atur jadwal, arsipkan
public static class KuisGuruEndpoints
{
    public static void MapKuisGuru(this RouteGroupBuilder g)
    {
        g.MapGet("/kuis", Daftar);
        g.MapPost("/kuis", Buat);
        g.MapPatch("/kuis/{id:int}/arsip", Arsip);
        g.MapDelete("/kuis/{id:int}", Hapus);
    }

    private static async Task<IResult> Daftar(ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var data = await c.DaftarAsync(
            @"SELECT k.id, k.judul, kl.nama AS kelas, k.jadwal_tayang AS jadwal,
                k.diarsipkan AS arsip,
                (SELECT COUNT(*) FROM kuis_soal x WHERE x.kuis_id = k.id) AS jumlahSoal,
                (SELECT COUNT(DISTINCT p.siswa_id) FROM percobaan p
                   WHERE p.kuis_id = k.id AND p.selesai IS NOT NULL) AS peserta
              FROM kuis k JOIN kelas kl ON kl.id = k.kelas_id
              WHERE kl.guru_id = @gid ORDER BY k.jadwal_tayang DESC",
            new { gid = user.Id() });
        return Results.Ok(data);
    }

    private static async Task<IResult> Buat(KuisReq r, ClaimsPrincipal user, Db db)
    {
        var galat = Validasi.Teks(r.Judul, "Judul kuis", 3, 100);
        if (galat is not null) return Respon.Salah(galat);

        var ids = r.SoalIds?.Distinct().ToList() ?? new List<int>();
        if (ids.Count is < 1 or > 50) return Respon.Salah("Pilih 1–50 soal untuk kuis ini.");

        var gid = user.Id();
        using var c = await db.BukaAsync();
        if (!await GuruEndpoints.PunyaKelas(c, r.KelasId, gid))
            return Respon.TidakAda("Kelas tidak ditemukan.");

        // Semua soal harus milik guru ini
        var milik = await c.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM soal WHERE guru_id = @gid AND id IN @ids", new { gid, ids });
        if (milik != ids.Count) return Respon.Salah("Ada soal yang tidak valid.");

        await using var tx = await c.BeginTransactionAsync();
        var kuisId = await c.ExecuteScalarAsync<int>(
            @"INSERT INTO kuis (kelas_id, judul, jadwal_tayang) VALUES (@kelas, @judul, @jadwal);
              SELECT LAST_INSERT_ID();",
            new
            {
                kelas = r.KelasId,
                judul = r.Judul!.Trim(),
                jadwal = (r.JadwalTayang ?? DateTime.UtcNow).ToUniversalTime(),
            }, tx);

        for (var i = 0; i < ids.Count; i++)
        {
            await c.ExecuteAsync(
                "INSERT INTO kuis_soal (kuis_id, soal_id, urutan) VALUES (@kuisId, @soal, @urutan)",
                new { kuisId, soal = ids[i], urutan = i + 1 }, tx);
        }
        await tx.CommitAsync();
        return Results.Ok(new { pesan = "Kuis dibuat.", id = kuisId });
    }

    private static async Task<IResult> Arsip(int id, ArsipReq r, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var n = await c.ExecuteAsync(
            @"UPDATE kuis k JOIN kelas kl ON kl.id = k.kelas_id
              SET k.diarsipkan = @arsip WHERE k.id = @id AND kl.guru_id = @gid",
            new { arsip = r.Diarsipkan, id, gid = user.Id() });
        return n == 0 ? Respon.TidakAda("Kuis tidak ditemukan.")
                      : Results.Ok(new { pesan = r.Diarsipkan ? "Kuis diarsipkan." : "Kuis dibuka lagi." });
    }

    private static async Task<IResult> Hapus(int id, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var n = await c.ExecuteAsync(
            @"DELETE k FROM kuis k JOIN kelas kl ON kl.id = k.kelas_id
              WHERE k.id = @id AND kl.guru_id = @gid", new { id, gid = user.Id() });
        return n == 0 ? Respon.TidakAda("Kuis tidak ditemukan.")
                      : Results.Ok(new { pesan = "Kuis dihapus." });
    }
}
