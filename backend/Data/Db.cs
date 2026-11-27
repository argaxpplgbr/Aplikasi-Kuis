using MySqlConnector;

namespace ArenaKuis.Data;

// Pabrik koneksi MySQL: koneksi baru per permintaan (pool diurus driver)
public sealed class Db(IConfiguration config)
{
    private readonly string _koneksi = config.GetConnectionString("Mysql")
        ?? throw new InvalidOperationException("ConnectionStrings:Mysql belum diisi.");

    public async Task<MySqlConnection> BukaAsync()
    {
        var konek = new MySqlConnection(_koneksi);
        await konek.OpenAsync();
        return konek;
    }
}
