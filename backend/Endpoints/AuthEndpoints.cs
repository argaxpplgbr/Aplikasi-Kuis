using System.Security.Claims;
using ArenaKuis.Data;
using ArenaKuis.Http;
using ArenaKuis.Security;
using Dapper;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using MySqlConnector;

namespace ArenaKuis.Endpoints;

public record DaftarReq(
    string? Role, string? Nama, string? Username,
    string? Email, string? Password, string? KodeGuru);

public record MasukReq(string? Role, string? Username, string? Password);

public static class AuthEndpoints
{
    private const int MaksGagal = 5;
    private static readonly TimeSpan LamaKunci = TimeSpan.FromMinutes(5);

    // Hash palsu: waktu cek tetap sama walau username tidak ada (cegah user enumeration)
    private static readonly string HashPalsu =
        BCrypt.Net.BCrypt.HashPassword("tidak-dipakai-di-mana-pun", 12);

    private sealed class AkunRow
    {
        public int Id { get; set; }
        public string Nama { get; set; } = "";
        public string Hash { get; set; } = "";
        public int Gagal { get; set; }
        public DateTime? Kunci { get; set; }
    }

    public static void MapAuth(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/auth");
        g.MapPost("/daftar", Daftar).RequireRateLimiting("auth");
        g.MapPost("/masuk", Masuk).RequireRateLimiting("auth");
        g.MapPost("/keluar", Keluar);
        g.MapGet("/saya", Saya).RequireAuthorization();
    }

    // Nama tabel hanya boleh dari daftar ini (bukan dari input mentah)
    private static string? Tabel(string? role) => role switch
    {
        "siswa" => "siswa",
        "guru" => "guru",
        _ => null,
    };

    private static async Task<IResult> Daftar(DaftarReq r, Db db, IConfiguration cfg)
    {
        var tabel = Tabel(r.Role);
        if (tabel is null) return Respon.Salah("Peran tidak valid.");

        var user = r.Username?.Trim().ToLowerInvariant();
        var email = r.Email?.Trim().ToLowerInvariant();
        var nama = r.Nama?.Trim();
        var galat = Validasi.Akun(nama, user, email, r.Password);
        if (galat is not null) return Respon.Salah(galat);

        // Siswa tidak boleh membuat akun guru tanpa kode undangan
        if (tabel == "guru" &&
            !Validasi.KodeGuruBenar(r.KodeGuru, cfg["Keamanan:KodeUndanganGuru"]))
            return Respon.Terlarang("Kode undangan guru salah.");

        var hash = BCrypt.Net.BCrypt.HashPassword(r.Password, 12);
        using var c = await db.BukaAsync();
        try
        {
            // {tabel} aman: nilainya hanya "siswa" atau "guru" dari switch di atas
            await c.ExecuteAsync(
                $"INSERT INTO {tabel} (nama, username, email, password_hash) " +
                "VALUES (@nama, @user, @email, @hash)",
                new { nama, user, email, hash });
        }
        catch (MySqlException e) when (e.ErrorCode == MySqlErrorCode.DuplicateKeyEntry)
        {
            return Respon.Bentrok("Username atau email sudah dipakai.");
        }
        return Results.Ok(new { pesan = "Akun berhasil dibuat. Silakan masuk." });
    }

    private static async Task<IResult> Masuk(MasukReq r, HttpContext ctx, Db db)
    {
        var tabel = Tabel(r.Role);
        var user = r.Username?.Trim().ToLowerInvariant();
        if (tabel is null || string.IsNullOrEmpty(user) || string.IsNullOrEmpty(r.Password))
            return Respon.Salah("Isi username dan password.");

        const string umum = "Username atau password salah.";
        using var c = await db.BukaAsync();
        var akun = await c.QueryFirstOrDefaultAsync<AkunRow>(
            $"SELECT id, nama, password_hash AS Hash, gagal_login AS Gagal, " +
            $"terkunci_sampai AS Kunci FROM {tabel} WHERE username = @user",
            new { user });

        var sekarang = DateTime.UtcNow;
        if (akun?.Kunci > sekarang)
            return Respon.Terkunci("Terlalu banyak percobaan. Coba lagi beberapa menit.");

        var cocok = BCrypt.Net.BCrypt.Verify(r.Password, akun?.Hash ?? HashPalsu);
        if (akun is null || !cocok)
        {
            if (akun is not null) await CatatGagal(c, tabel, akun, sekarang);
            return Respon.Salah(umum);
        }

        await c.ExecuteAsync(
            $"UPDATE {tabel} SET gagal_login = 0, terkunci_sampai = NULL WHERE id = @id",
            new { id = akun.Id });

        var identitas = new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, akun.Id.ToString()),
            new Claim(ClaimTypes.Name, akun.Nama),
            new Claim(ClaimTypes.Role, tabel),
        }, CookieAuthenticationDefaults.AuthenticationScheme);

        await ctx.SignInAsync(new ClaimsPrincipal(identitas));
        return Results.Ok(new { role = tabel });
    }

    // Kunci akun sementara setelah 5 kali salah password
    private static Task CatatGagal(MySqlConnection c, string tabel, AkunRow a, DateTime now)
    {
        var gagal = a.Gagal + 1;
        DateTime? kunci = gagal >= MaksGagal ? now + LamaKunci : null;
        if (kunci is not null) gagal = 0;
        return c.ExecuteAsync(
            $"UPDATE {tabel} SET gagal_login = @gagal, terkunci_sampai = @kunci WHERE id = @id",
            new { gagal, kunci, id = a.Id });
    }

    private static async Task<IResult> Keluar(HttpContext ctx)
    {
        await ctx.SignOutAsync();
        return Results.Ok(new { pesan = "Sampai jumpa!" });
    }

    // Info singkat untuk sidebar dan topbar
    private static async Task<IResult> Saya(ClaimsPrincipal user, Db db)
    {
        var id = user.Id();
        var role = user.FindFirstValue(ClaimTypes.Role);
        using var c = await db.BukaAsync();

        if (role == "siswa")
        {
            var s = await c.SatuAsync(
                @"SELECT s.nama, s.point AS poin, sk.emoji, sk.warna,
                    (SELECT kl.nama FROM kelas_siswa ks JOIN kelas kl ON kl.id = ks.kelas_id
                     WHERE ks.siswa_id = s.id ORDER BY ks.bergabung_pada DESC LIMIT 1) AS kelas
                  FROM siswa s JOIN skin sk ON sk.id = s.skin_aktif_id WHERE s.id = @id",
                new { id });
            return s is null ? Results.Unauthorized() : Results.Ok(new { role, profil = s });
        }

        var g = await c.SatuAsync("SELECT nama FROM guru WHERE id = @id", new { id });
        return g is null ? Results.Unauthorized() : Results.Ok(new { role, profil = g });
    }
}
