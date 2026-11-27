using System.Threading.RateLimiting;
using ArenaKuis.Data;
using ArenaKuis.Endpoints;
using ArenaKuis.Http;
using ArenaKuis.Security;
using Microsoft.AspNetCore.Authentication.Cookies;

var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    WebRootPath = Lokasi.CariFrontend(), // folder frontend disajikan sebagai situs
});

// Tolak jika masih memakai nilai contoh saat produksi
if (!builder.Environment.IsDevelopment())
{
    var konek = builder.Configuration.GetConnectionString("Mysql") ?? "";
    var kode = builder.Configuration["Keamanan:KodeUndanganGuru"] ?? "";
    if (konek.Contains("GANTI") || kode.StartsWith("GANTI"))
        throw new InvalidOperationException("Ganti password DB dan kode guru dulu.");
}

builder.WebHost.ConfigureKestrel(o =>
{
    o.AddServerHeader = false;
    o.Limits.MaxRequestBodySize = 64 * 1024; // body maksimal 64 KB
});

builder.Services.AddSingleton<Db>();

// Sesi memakai cookie HttpOnly + SameSite=Strict (tidak bisa dibaca JavaScript)
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "arena_sesi";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Strict;
        o.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        o.ExpireTimeSpan = TimeSpan.FromHours(8);
        o.SlidingExpiration = true;
        // API harus membalas kode status, bukan mengalihkan ke halaman login
        o.Events.OnRedirectToLogin = c =>
        {
            c.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        o.Events.OnRedirectToAccessDenied = c =>
        {
            c.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("Siswa", p => p.RequireRole("siswa"))
    .AddPolicy("Guru", p => p.RequireRole("guru"));

// Batasi percobaan masuk/daftar: 10 kali per menit per IP
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 10,
            Window = TimeSpan.FromMinutes(1),
        }));
});

var app = builder.Build();

// Jangan bocorkan detail galat ke pengguna
app.UseExceptionHandler(salah => salah.Run(async ctx =>
{
    ctx.Response.StatusCode = StatusCodes.Status500InternalServerError;
    await ctx.Response.WriteAsJsonAsync(new { pesan = "Terjadi gangguan di server." });
}));

if (!app.Environment.IsDevelopment()) app.UseHsts();

app.UseMiddleware<KeamananMiddleware>();
app.UseRateLimiter();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();

app.MapAuth();
app.MapSiswa();
app.MapGuru();

app.Run();
