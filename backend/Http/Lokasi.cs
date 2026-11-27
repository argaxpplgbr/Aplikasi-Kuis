namespace ArenaKuis.Http;

public static class Lokasi
{
    // Naik dari folder build sampai ketemu folder "frontend"
    public static string CariFrontend()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var calon = Path.Combine(dir.FullName, "frontend");
            if (Directory.Exists(calon)) return calon;
            dir = dir.Parent;
        }
        throw new DirectoryNotFoundException("Folder 'frontend' tidak ditemukan.");
    }
}
