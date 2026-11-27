using System.Security.Claims;
using System.Text.RegularExpressions;
using ArenaKuis.Data;
using ArenaKuis.Http;
using Dapper;
using MySqlConnector;

namespace ArenaKuis.Endpoints;

public record KodeReq(string? Kode);

public static class SiswaEndpoints
{
    public static void MapSiswa(this IEndpointRouteBuilder app)
    {
        // Seluruh rute siswa hanya bisa diakses role "siswa"
        var g = app.MapGroup("/api/siswa").RequireAuthorization("Siswa");
        g.MapGet("/beranda", Beranda);
        g.MapGet("/kelas", DaftarKelas);
        g.MapPost("/kelas/gabung", GabungKelas);
        g.MapGet("/kelas/{kelasId:int}/anggota", Anggota);
        g.MapDelete("/kelas/{kelasId:int}", KeluarKelas);
        g.MapGet("/peringkat", Peringkat);
        g.MapGet("/toko", Toko);
        g.MapPost("/toko/{skinId:int}/beli", Beli);
        g.MapPost("/toko/{skinId:int}/pakai", Pakai);
        g.MapKuisSiswa();
    }

    // ---------- Beranda ----------
    private static async Task<IResult> Beranda(ClaimsPrincipal user, Db db)
    {
        var sid = user.Id();
        var now = DateTime.UtcNow;
        using var c = await db.BukaAsync();

        var profil = await c.SatuAsync(
            "SELECT nama, point AS poin FROM siswa WHERE id = @sid", new { sid });

        var kelas = await c.SatuAsync(
            @"SELECT kl.id, kl.nama FROM kelas_siswa ks
              JOIN kelas kl ON kl.id = ks.kelas_id
              WHERE ks.siswa_id = @sid ORDER BY ks.bergabung_pada DESC LIMIT 1",
            new { sid });

        var peringkat = 0;
        if (kelas is not null)
        {
            peringkat = await c.ExecuteScalarAsync<int>(
                @"SELECT 1 + COUNT(*) FROM kelas_siswa ks JOIN siswa s ON s.id = ks.siswa_id
                  WHERE ks.kelas_id = @kelasId
                    AND s.point > (SELECT point FROM siswa WHERE id = @sid)",
                new { kelasId = Convert.ToInt32(kelas["id"]), sid });
        }

        var selesai = await c.ExecuteScalarAsync<int>(
            @"SELECT COUNT(DISTINCT kuis_id) FROM percobaan
              WHERE siswa_id = @sid AND selesai IS NOT NULL", new { sid });

        var akurasi = await c.ExecuteScalarAsync<int>(
            @"SELECT COALESCE(ROUND(100 * SUM(j.benar) / NULLIF(COUNT(*), 0)), 0)
              FROM jawaban j JOIN percobaan p ON p.id = j.percobaan_id
              WHERE p.siswa_id = @sid", new { sid });

        var tayang = await c.ExecuteScalarAsync<int>(
            @"SELECT COUNT(*) FROM kuis k
              JOIN kelas_siswa ks ON ks.kelas_id = k.kelas_id AND ks.siswa_id = @sid
              WHERE k.jadwal_tayang <= @now", new { sid, now });

        const string dasarKuis = @"
            SELECT k.id, k.judul, kl.nama AS kelas, k.jadwal_tayang AS jadwal,
              (SELECT COUNT(*) FROM kuis_soal x WHERE x.kuis_id = k.id) AS jumlahSoal,
              (SELECT COALESCE(SUM(s.batas_detik), 0) FROM kuis_soal x
                 JOIN soal s ON s.id = x.soal_id WHERE x.kuis_id = k.id) AS totalDetik
            FROM kuis k
            JOIN kelas kl ON kl.id = k.kelas_id
            JOIN kelas_siswa ks ON ks.kelas_id = k.kelas_id AND ks.siswa_id = @sid
            WHERE k.diarsipkan = 0 ";

        var pilihan = await c.SatuAsync(dasarKuis + @"
            AND k.jadwal_tayang <= @now
            AND NOT EXISTS (SELECT 1 FROM percobaan p WHERE p.kuis_id = k.id
                            AND p.siswa_id = @sid AND p.selesai IS NOT NULL)
            ORDER BY k.jadwal_tayang DESC LIMIT 1", new { sid, now });

        var berikutnya = await c.SatuAsync(dasarKuis + @"
            AND k.jadwal_tayang > @now ORDER BY k.jadwal_tayang LIMIT 1", new { sid, now });

        return Results.Ok(new
        {
            profil, kelas, peringkat,
            kuisSelesai = selesai,
            akurasi,
            progres = tayang == 0 ? 0 : Math.Min(100, selesai * 100 / tayang),
            kuisPilihan = pilihan,
            kuisBerikutnya = berikutnya,
        });
    }

    // ---------- Kelas ----------
    private static async Task<IResult> DaftarKelas(ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var data = await c.DaftarAsync(
            @"SELECT kl.id, kl.nama, g.nama AS guru,
                (SELECT COUNT(*) FROM kelas_siswa x WHERE x.kelas_id = kl.id) AS jumlahSiswa
              FROM kelas_siswa ks
              JOIN kelas kl ON kl.id = ks.kelas_id
              JOIN guru g ON g.id = kl.guru_id
              WHERE ks.siswa_id = @sid ORDER BY ks.bergabung_pada DESC",
            new { sid = user.Id() });
        return Results.Ok(data);
    }

    private static async Task<IResult> GabungKelas(KodeReq r, ClaimsPrincipal user, Db db)
    {
        var kode = (r.Kode ?? "").Trim().ToUpperInvariant();
        if (!Regex.IsMatch(kode, "^[A-Z0-9]{6}$"))
            return Respon.Salah("Kode kelas terdiri dari 6 huruf/angka.");

        using var c = await db.BukaAsync();
        var kelasId = await c.ExecuteScalarAsync<int?>(
            "SELECT id FROM kelas WHERE kode = @kode", new { kode });
        if (kelasId is null) return Respon.TidakAda("Kode kelas tidak ditemukan.");

        try
        {
            await c.ExecuteAsync(
                "INSERT INTO kelas_siswa (kelas_id, siswa_id) VALUES (@kelasId, @sid)",
                new { kelasId, sid = user.Id() });
        }
        catch (MySqlException e) when (e.ErrorCode == MySqlErrorCode.DuplicateKeyEntry)
        {
            return Respon.Bentrok("Kamu sudah bergabung di kelas ini.");
        }
        return Results.Ok(new { pesan = "Berhasil bergabung ke kelas." });
    }

    private static async Task<IResult> Anggota(int kelasId, ClaimsPrincipal user, Db db)
    {
        var sid = user.Id();
        using var c = await db.BukaAsync();
        var anggota = await c.ExecuteScalarAsync<bool>(
            "SELECT EXISTS(SELECT 1 FROM kelas_siswa WHERE kelas_id = @kelasId AND siswa_id = @sid)",
            new { kelasId, sid });
        if (!anggota) return Respon.Terlarang("Kamu bukan anggota kelas ini.");

        var data = await c.DaftarAsync(
            @"SELECT s.nama, sk.emoji, sk.warna, (s.id = @sid) AS saya
              FROM kelas_siswa ks JOIN siswa s ON s.id = ks.siswa_id
              JOIN skin sk ON sk.id = s.skin_aktif_id
              WHERE ks.kelas_id = @kelasId ORDER BY s.nama",
            new { kelasId, sid });
        return Results.Ok(data);
    }

    private static async Task<IResult> KeluarKelas(int kelasId, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var n = await c.ExecuteAsync(
            "DELETE FROM kelas_siswa WHERE kelas_id = @kelasId AND siswa_id = @sid",
            new { kelasId, sid = user.Id() });
        return n == 0
            ? Respon.TidakAda("Kamu tidak ada di kelas ini.")
            : Results.Ok(new { pesan = "Kamu sudah keluar dari kelas." });
    }

    // ---------- Papan peringkat ----------
    private static async Task<IResult> Peringkat(int? kelasId, ClaimsPrincipal user, Db db)
    {
        var sid = user.Id();
        using var c = await db.BukaAsync();

        if (kelasId is not null)
        {
            var anggota = await c.ExecuteScalarAsync<bool>(
                "SELECT EXISTS(SELECT 1 FROM kelas_siswa WHERE kelas_id = @kelasId AND siswa_id = @sid)",
                new { kelasId, sid });
            if (!anggota) return Respon.Terlarang("Kamu bukan anggota kelas ini.");
        }

        // Dua pilihan SQL tetap (tanpa sambung string dari input)
        const string kolom = @"SELECT s.id, s.nama, s.point AS poin, sk.emoji, sk.warna,
                                 (s.id = @sid) AS saya FROM siswa s
                               JOIN skin sk ON sk.id = s.skin_aktif_id ";
        var daftar = kelasId is null
            ? await c.DaftarAsync(kolom + "ORDER BY s.point DESC, s.nama LIMIT 20", new { sid })
            : await c.DaftarAsync(kolom +
                @"JOIN kelas_siswa ks ON ks.siswa_id = s.id AND ks.kelas_id = @kelasId
                  ORDER BY s.point DESC, s.nama LIMIT 20", new { sid, kelasId });

        var saya = await c.ExecuteScalarAsync<int>(
            @"SELECT 1 + COUNT(*) FROM siswa WHERE point >
              (SELECT point FROM siswa WHERE id = @sid)", new { sid });

        return Results.Ok(new { daftar, peringkatGlobalSaya = saya });
    }

    // ---------- Toko skin ----------
    private static async Task<IResult> Toko(ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var data = await c.DaftarAsync(
            @"SELECT s.id, s.nama, s.deskripsi, s.emoji, s.warna, s.harga,
                (s.harga = 0 OR EXISTS(SELECT 1 FROM skin_siswa x
                   WHERE x.skin_id = s.id AND x.siswa_id = @sid)) AS milik,
                (sw.skin_aktif_id = s.id) AS aktif
              FROM skin s JOIN siswa sw ON sw.id = @sid ORDER BY s.harga, s.id",
            new { sid = user.Id() });
        return Results.Ok(data);
    }

    private static async Task<IResult> Beli(int skinId, ClaimsPrincipal user, Db db)
    {
        var sid = user.Id();
        using var c = await db.BukaAsync();
        await using var tx = await c.BeginTransactionAsync();

        // Kunci baris siswa agar dua pembelian bersamaan tidak membuat poin minus
        var poin = await c.ExecuteScalarAsync<int>(
            "SELECT point FROM siswa WHERE id = @sid FOR UPDATE", new { sid }, tx);
        var harga = await c.ExecuteScalarAsync<int?>(
            "SELECT harga FROM skin WHERE id = @skinId", new { skinId }, tx);
        if (harga is null) return Respon.TidakAda("Skin tidak ditemukan.");

        var sudah = await c.ExecuteScalarAsync<bool>(
            "SELECT EXISTS(SELECT 1 FROM skin_siswa WHERE siswa_id = @sid AND skin_id = @skinId)",
            new { sid, skinId }, tx);
        if (sudah || harga == 0) return Respon.Bentrok("Skin ini sudah kamu miliki.");
        if (poin < harga) return Respon.Salah("Poinmu belum cukup untuk skin ini.");

        await c.ExecuteAsync(
            "UPDATE siswa SET point = point - @harga WHERE id = @sid", new { harga, sid }, tx);
        await c.ExecuteAsync(
            "INSERT INTO skin_siswa (siswa_id, skin_id) VALUES (@sid, @skinId)",
            new { sid, skinId }, tx);
        await tx.CommitAsync();
        return Results.Ok(new { pesan = "Skin berhasil dibeli!", poin = poin - harga });
    }

    private static async Task<IResult> Pakai(int skinId, ClaimsPrincipal user, Db db)
    {
        var sid = user.Id();
        using var c = await db.BukaAsync();
        var boleh = await c.ExecuteScalarAsync<bool>(
            @"SELECT EXISTS(SELECT 1 FROM skin s WHERE s.id = @skinId AND (s.harga = 0 OR
                EXISTS(SELECT 1 FROM skin_siswa x WHERE x.skin_id = s.id AND x.siswa_id = @sid)))",
            new { skinId, sid });
        if (!boleh) return Respon.Terlarang("Kamu belum memiliki skin ini.");

        await c.ExecuteAsync(
            "UPDATE siswa SET skin_aktif_id = @skinId WHERE id = @sid", new { skinId, sid });
        return Results.Ok(new { pesan = "Skin aktif diganti." });
    }
}
