namespace ArenaKuis.Security;

// Header keamanan + perlindungan CSRF tambahan untuk semua /api
public sealed class KeamananMiddleware(RequestDelegate next)
{
    private const string Csp =
        "default-src 'self'; " +
        "style-src 'self' https://fonts.googleapis.com; " +
        "font-src https://fonts.gstatic.com; " +
        "img-src 'self' data:; " +
        "frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

    public async Task InvokeAsync(HttpContext ctx)
    {
        var h = ctx.Response.Headers;
        h["Content-Security-Policy"] = Csp;
        h["X-Content-Type-Options"] = "nosniff";
        h["X-Frame-Options"] = "DENY";
        h["Referrer-Policy"] = "no-referrer";
        h["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";

        if (ctx.Request.Path.StartsWithSegments("/api"))
        {
            h.CacheControl = "no-store";

            // Form lintas-situs tidak bisa menambah header kustom ini
            var tulis = !HttpMethods.IsGet(ctx.Request.Method);
            if (tulis && ctx.Request.Headers["X-Permintaan"] != "arena")
            {
                ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
                await ctx.Response.WriteAsJsonAsync(new { pesan = "Permintaan ditolak." });
                return;
            }
        }
        await next(ctx);
    }
}
