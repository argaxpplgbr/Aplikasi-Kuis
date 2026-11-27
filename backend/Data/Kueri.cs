using Dapper;
using MySqlConnector;

namespace ArenaKuis.Data;

// Ekstensi kecil: hasil SQL jadi dictionary agar mudah jadi JSON
// SEMUA query wajib memakai parameter (@nama), tidak boleh menyambung string
public static class Kueri
{
    public static async Task<List<Dictionary<string, object?>>> DaftarAsync(
        this MySqlConnection c, string sql, object? param = null, MySqlTransaction? tx = null)
    {
        var baris = await c.QueryAsync(sql, param, tx);
        return baris.Select(b => Ubah((object)b)).ToList();
    }

    public static async Task<Dictionary<string, object?>?> SatuAsync(
        this MySqlConnection c, string sql, object? param = null, MySqlTransaction? tx = null)
    {
        var baris = await c.QueryFirstOrDefaultAsync(sql, param, tx);
        return baris is null ? null : Ubah((object)baris);
    }

    private static Dictionary<string, object?> Ubah(object baris) =>
        ((IDictionary<string, object>)baris)
            .ToDictionary(p => p.Key, p => (object?)p.Value);
}
