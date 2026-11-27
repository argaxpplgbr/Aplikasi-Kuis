using System.Security.Claims;

namespace ArenaKuis.Http;

// Bentuk respon galat yang seragam: { "pesan": "..." }
public static class Respon
{
    private static IResult Pesan(int kode, string pesan) =>
        Results.Json(new { pesan }, statusCode: kode);

    public static IResult Salah(string pesan) => Pesan(400, pesan);
    public static IResult Terlarang(string pesan) => Pesan(403, pesan);
    public static IResult TidakAda(string pesan) => Pesan(404, pesan);
    public static IResult Bentrok(string pesan) => Pesan(409, pesan);
    public static IResult Terkunci(string pesan) => Pesan(429, pesan);

    // Ambil id pengguna dari cookie sesi
    public static int Id(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
