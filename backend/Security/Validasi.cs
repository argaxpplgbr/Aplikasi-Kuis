using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace ArenaKuis.Security;

// Validasi input di sisi server (validasi di browser hanya pelengkap)
public static partial class Validasi
{
    [GeneratedRegex("^[a-z0-9_]{3,30}$")]
    private static partial Regex PolaUser();

    [GeneratedRegex(@"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")]
    private static partial Regex PolaEmail();

    // Username harus sudah di-trim dan huruf kecil sebelum masuk sini
    public static string? Akun(string? nama, string? user, string? email, string? sandi)
    {
        var n = nama?.Trim() ?? "";
        if (n.Length is < 2 or > 80) return "Nama harus 2–80 karakter.";
        if (user is null || !PolaUser().IsMatch(user))
            return "Username 3–30 karakter: huruf kecil, angka, atau garis bawah.";
        if (email is null || email.Length > 100 || !PolaEmail().IsMatch(email))
            return "Format email tidak valid.";
        return Sandi(sandi);
    }

    public static string? Sandi(string? s)
    {
        if (s is null || s.Length < 8) return "Password minimal 8 karakter.";
        if (Encoding.UTF8.GetByteCount(s) > 72) return "Password maksimal 72 byte.";
        if (!s.Any(char.IsUpper) || !s.Any(char.IsLower) || !s.Any(char.IsDigit))
            return "Password harus punya huruf besar, huruf kecil, dan angka.";
        return null;
    }

    public static string? Teks(string? v, string label, int min, int maks)
    {
        var panjang = v?.Trim().Length ?? 0;
        return panjang < min || panjang > maks
            ? $"{label} harus {min}–{maks} karakter."
            : null;
    }

    // Bandingkan kode undangan dengan waktu konstan
    public static bool KodeGuruBenar(string? input, string? asli)
    {
        if (string.IsNullOrEmpty(input) || string.IsNullOrEmpty(asli)) return false;
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(input), Encoding.UTF8.GetBytes(asli));
    }
}
