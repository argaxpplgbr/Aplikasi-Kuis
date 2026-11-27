using System.Security.Claims;
using ArenaKuis.Data;
using ArenaKuis.Http;
using ArenaKuis.Security;
using Dapper;
using MySqlConnector;

namespace ArenaKuis.Endpoints;

public record SoalReq(
    string? Kategori, string? Pertanyaan,
    string? OpsiA, string? OpsiB, string? OpsiC, string? OpsiD,
    string? JawabanBenar, int BatasDetik);

// Bank soal C# milik guru (tambah, ubah, kategori, hapus)
public static class SoalEndpoints
{
    public static void MapSoal(this RouteGroupBuilder g)
    {
        g.MapGet("/soal", Daftar);
        g.MapPost("/soal", Tambah);
        g.MapPut("/soal/{id:int}", Ubah);
        g.MapDelete("/soal/{id:int}", Hapus);
    }

    private static string? Cek(SoalReq r)
    {
        return Validasi.Teks(r.Kategori, "Kategori", 2, 40)
            ?? Validasi.Teks(r.Pertanyaan, "Pertanyaan", 5, 600)
            ?? Validasi.Teks(r.OpsiA, "Opsi A", 1, 200)
            ?? Validasi.Teks(r.OpsiB, "Opsi B", 1, 200)
            ?? Validasi.Teks(r.OpsiC, "Opsi C", 1, 200)
            ?? Validasi.Teks(r.OpsiD, "Opsi D", 1, 200)
            ?? ((r.JawabanBenar is "a" or "b" or "c" or "d") ? null : "Pilih jawaban yang benar.")
            ?? ((r.BatasDetik is >= 5 and <= 120) ? null : "Batas waktu 5–120 detik.");
    }

    // Parameter SQL dari request yang sudah divalidasi
    private static object Param(SoalReq r, int gid, int id = 0) => new
    {
        gid, id,
        kat = r.Kategori!.Trim(), tanya = r.Pertanyaan!.Trim(),
        a = r.OpsiA!.Trim(), b = r.OpsiB!.Trim(),
        c = r.OpsiC!.Trim(), d = r.OpsiD!.Trim(),
        benar = r.JawabanBenar, detik = r.BatasDetik,
    };

    private static async Task<IResult> Daftar(string? kategori, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        var gid = user.Id();
        var soal = await c.DaftarAsync(
            @"SELECT id, kategori, pertanyaan, opsi_a AS opsiA, opsi_b AS opsiB,
                opsi_c AS opsiC, opsi_d AS opsiD, jawaban_benar AS jawabanBenar,
                batas_detik AS batasDetik
              FROM soal WHERE guru_id = @gid AND (@kategori IS NULL OR kategori = @kategori)
              ORDER BY id DESC",
            new { gid, kategori = string.IsNullOrWhiteSpace(kategori) ? null : kategori });

        var kategoriAda = await c.DaftarAsync(
            "SELECT DISTINCT kategori FROM soal WHERE guru_id = @gid ORDER BY kategori",
            new { gid });
        return Results.Ok(new { soal, kategori = kategoriAda.Select(k => k["kategori"]) });
    }

    private static async Task<IResult> Tambah(SoalReq r, ClaimsPrincipal user, Db db)
    {
        var galat = Cek(r);
        if (galat is not null) return Respon.Salah(galat);

        using var c = await db.BukaAsync();
        await c.ExecuteAsync(
            @"INSERT INTO soal (guru_id, kategori, pertanyaan, opsi_a, opsi_b, opsi_c, opsi_d,
                                jawaban_benar, batas_detik)
              VALUES (@gid, @kat, @tanya, @a, @b, @c, @d, @benar, @detik)",
            Param(r, user.Id()));
        return Results.Ok(new { pesan = "Soal ditambahkan." });
    }

    private static async Task<IResult> Ubah(int id, SoalReq r, ClaimsPrincipal user, Db db)
    {
        var galat = Cek(r);
        if (galat is not null) return Respon.Salah(galat);

        using var c = await db.BukaAsync();
        var n = await c.ExecuteAsync(
            @"UPDATE soal SET kategori = @kat, pertanyaan = @tanya, opsi_a = @a, opsi_b = @b,
                opsi_c = @c, opsi_d = @d, jawaban_benar = @benar, batas_detik = @detik
              WHERE id = @id AND guru_id = @gid",
            Param(r, user.Id(), id));
        return n == 0 ? Respon.TidakAda("Soal tidak ditemukan.")
                      : Results.Ok(new { pesan = "Soal diperbarui." });
    }

    private static async Task<IResult> Hapus(int id, ClaimsPrincipal user, Db db)
    {
        using var c = await db.BukaAsync();
        try
        {
            var n = await c.ExecuteAsync(
                "DELETE FROM soal WHERE id = @id AND guru_id = @gid", new { id, gid = user.Id() });
            return n == 0 ? Respon.TidakAda("Soal tidak ditemukan.")
                          : Results.Ok(new { pesan = "Soal dihapus." });
        }
        catch (MySqlException e) when (e.ErrorCode == MySqlErrorCode.RowIsReferenced2)
        {
            return Respon.Bentrok("Soal ini dipakai di sebuah kuis, hapus kuisnya dulu.");
        }
    }
}
