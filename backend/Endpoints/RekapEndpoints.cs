using System.Globalization;
using System.Security.Claims;
using System.Text;
using ArenaKuis.Data;
using ArenaKuis.Http;
using Dapper;

namespace ArenaKuis.Endpoints;

// Rekap nilai (+ unduh CSV) dan data grafik perkembangan untuk dashboard guru
public static class RekapEndpoints
{
    // Nilai = jawaban benar / jumlah soal x 100. Hanya percobaan resmi (poin_sah = 1)
    private const string DasarRekap = @"
        FROM percobaan p
        JOIN siswa s ON s.id = p.siswa_id
        JOIN kuis k ON k.id = p.kuis_id
        JOIN kelas kl ON kl.id = k.kelas_id
        JOIN (SELECT kuis_id, COUNT(*) AS n FROM kuis_soal GROUP BY kuis_id) q
          ON q.kuis_id = k.id
        WHERE kl.guru_id = @gid AND p.poin_sah = 1 AND p.selesai IS NOT NULL
          AND (@kelasId IS NULL OR kl.id = @kelasId)
          AND (@awal IS NULL OR p.selesai >= @awal)
          AND (@akhir IS NULL OR p.selesai < @akhir) ";

    public static void MapRekap(this RouteGroupBuilder g)
    {
        g.MapGet("/rekap", Rekap);
        g.MapGet("/rekap/unduh", Unduh);
        g.MapGet("/analitik", Analitik);
    }

    // Filter: kelas, rentang tanggal (yyyy-MM-dd), atau bulan (yyyy-MM)
    private static (int? kelas, DateTime? awal, DateTime? akhir, string? galat) Filter(
        int? kelasId, string? dari, string? sampai, string? bulan)
    {
        DateTime? awal = null, akhir = null;
        if (!string.IsNullOrEmpty(bulan))
        {
            if (!DateTime.TryParseExact(bulan, "yyyy-MM", CultureInfo.InvariantCulture,
                    DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var b))
                return (null, null, null, "Format bulan harus yyyy-MM.");
            awal = b;
            akhir = b.AddMonths(1);
        }
        else
        {
            if (!string.IsNullOrEmpty(dari))
            {
                if (!DateTime.TryParseExact(dari, "yyyy-MM-dd", CultureInfo.InvariantCulture,
                        DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var d))
                    return (null, null, null, "Format tanggal awal harus yyyy-MM-dd.");
                awal = d;
            }
            if (!string.IsNullOrEmpty(sampai))
            {
                if (!DateTime.TryParseExact(sampai, "yyyy-MM-dd", CultureInfo.InvariantCulture,
                        DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var s))
                    return (null, null, null, "Format tanggal akhir harus yyyy-MM-dd.");
                akhir = s.AddDays(1); // sampai akhir hari tersebut
            }
        }
        return (kelasId, awal, akhir, null);
    }

    private const string KolomRekap = @"
        SELECT s.nama AS siswa, kl.nama AS kelas, k.judul AS kuis, p.skor,
               p.jumlah_benar AS benar, q.n AS total,
               ROUND(100 * p.jumlah_benar / q.n) AS nilai, p.selesai AS waktu ";

    private static async Task<IResult> Rekap(
        int? kelasId, string? dari, string? sampai, string? bulan, ClaimsPrincipal user, Db db)
    {
        var f = Filter(kelasId, dari, sampai, bulan);
        if (f.galat is not null) return Respon.Salah(f.galat);

        using var c = await db.BukaAsync();
        var data = await c.DaftarAsync(
            KolomRekap + DasarRekap + "ORDER BY p.selesai DESC LIMIT 1000",
            new { gid = user.Id(), kelasId = f.kelas, awal = f.awal, akhir = f.akhir });
        return Results.Ok(data);
    }

    private static async Task<IResult> Unduh(
        int? kelasId, string? dari, string? sampai, string? bulan, ClaimsPrincipal user, Db db)
    {
        var f = Filter(kelasId, dari, sampai, bulan);
        if (f.galat is not null) return Respon.Salah(f.galat);

        using var c = await db.BukaAsync();
        var data = await c.DaftarAsync(
            KolomRekap + DasarRekap + "ORDER BY kl.nama, s.nama, p.selesai",
            new { gid = user.Id(), kelasId = f.kelas, awal = f.awal, akhir = f.akhir });

        var csv = new StringBuilder("Siswa,Kelas,Kuis,Benar,Total,Nilai,Skor,Waktu Selesai\n");
        foreach (var b in data)
        {
            csv.AppendLine(string.Join(",",
                Sel(b["siswa"]), Sel(b["kelas"]), Sel(b["kuis"]), Sel(b["benar"]),
                Sel(b["total"]), Sel(b["nilai"]), Sel(b["skor"]),
                Sel(((DateTime)b["waktu"]!).ToString("yyyy-MM-dd HH:mm") + " UTC")));
        }

        // BOM agar Excel membaca UTF-8 dengan benar
        var isi = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv.ToString()));
        return Results.File(isi.ToArray(), "text/csv; charset=utf-8", "rekap-nilai.csv");
    }

    // Escape CSV + cegah CSV injection (sel yang diawali = + - @ dibaca Excel sebagai rumus)
    private static string Sel(object? nilai)
    {
        var t = Convert.ToString(nilai, CultureInfo.InvariantCulture) ?? "";
        if (t.Length > 0 && "=+-@\t\r".Contains(t[0])) t = "'" + t;
        return "\"" + t.Replace("\"", "\"\"") + "\"";
    }

    // Data grafik: tren rata-rata nilai per kuis + akurasi per kategori soal
    private static async Task<IResult> Analitik(int? kelasId, ClaimsPrincipal user, Db db)
    {
        var gid = user.Id();
        using var c = await db.BukaAsync();

        var tren = await c.DaftarAsync(
            @"SELECT k.id, k.judul, k.jadwal_tayang AS tanggal, COUNT(p.id) AS peserta,
                COALESCE(ROUND(AVG(100 * p.jumlah_benar / q.n)), 0) AS rataNilai
              FROM kuis k
              JOIN kelas kl ON kl.id = k.kelas_id
              JOIN (SELECT kuis_id, COUNT(*) AS n FROM kuis_soal GROUP BY kuis_id) q
                ON q.kuis_id = k.id
              LEFT JOIN percobaan p ON p.kuis_id = k.id AND p.poin_sah = 1
                AND p.selesai IS NOT NULL
              WHERE kl.guru_id = @gid AND (@kelasId IS NULL OR kl.id = @kelasId)
              GROUP BY k.id, k.judul, k.jadwal_tayang
              ORDER BY k.jadwal_tayang DESC LIMIT 12",
            new { gid, kelasId });
        tren.Reverse(); // urut dari lama ke baru

        var kategori = await c.DaftarAsync(
            @"SELECT so.kategori, COUNT(*) AS jumlah,
                ROUND(100 * SUM(j.benar) / COUNT(*)) AS akurasi
              FROM jawaban j
              JOIN percobaan p ON p.id = j.percobaan_id
              JOIN kuis k ON k.id = p.kuis_id
              JOIN kelas kl ON kl.id = k.kelas_id
              JOIN soal so ON so.id = j.soal_id
              WHERE kl.guru_id = @gid AND p.poin_sah = 1 AND p.selesai IS NOT NULL
                AND (@kelasId IS NULL OR kl.id = @kelasId)
              GROUP BY so.kategori ORDER BY akurasi",
            new { gid, kelasId });

        return Results.Ok(new { tren, kategori });
    }
}
