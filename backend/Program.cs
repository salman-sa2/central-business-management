using Microsoft.AspNetCore.RateLimiting;
using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using CentralBusinessManagement.Security;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Threading.RateLimiting;

var seed = args is ["seed-demo-admin" or "seed-nova-company-manager" or "seed-izmir-accountant" or "seed-branch-manager"] ? args[0] : null;
var builder = WebApplication.CreateBuilder(seed == null ? args : []);
var services = builder.Services;
CentralBusinessManagement.Services.Business.DisplayZone = TimeZoneInfo.FindSystemTimeZoneById(builder.Configuration["Business:DisplayZone"] ?? "Asia/Riyadh");
services.AddControllers();
services.AddOpenApi();
services.AddProblemDetails();

// ==========================================
// VERİTABANI BAĞLANTISI
// ==========================================
// Yerel test sunucusu dışında hem sertifika zinciri hem sunucu adı doğrulanır.
var connection = new NpgsqlConnectionStringBuilder(builder.Configuration.GetConnectionString("Postgres")
    ?? throw new InvalidOperationException("Configure ConnectionStrings:Postgres."));
if (!builder.Environment.IsDevelopment() || connection.Host is not ("localhost" or "127.0.0.1" or "::1"))
{
    connection.SslMode = SslMode.VerifyFull;
    var ca = Path.GetFullPath("../database/prod-ca-2021.crt", builder.Environment.ContentRootPath);
    if (File.Exists(ca)) connection.RootCertificate = ca;
}
services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connection.ConnectionString));
var providerMode = new CentralBusinessManagement.Services.ProviderMode(builder.Environment.IsDevelopment(), connection);
services.AddSingleton(providerMode);
services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
services.AddScoped<Access>();
services.AddScoped<CentralBusinessManagement.Services.Integration>();
services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "CBM.Session";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Strict;
        o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
        o.ExpireTimeSpan = TimeSpan.FromHours(4);
        o.SlidingExpiration = false;
        o.Events.OnValidatePrincipal = async ctx =>
        {
            if (!await ctx.HttpContext.RequestServices.GetRequiredService<Access>()
                    .Load(ctx.Principal!, ctx.HttpContext.RequestAborted)) ctx.RejectPrincipal();
        };
    });
services.AddAuthorization();
services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("entry", ctx => RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString() ?? "-",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 12, Window = TimeSpan.FromMinutes(1) }));
    o.AddConcurrencyLimiter("files", x => x.PermitLimit = 2);
});
services.AddHttpClient("external", client => client.Timeout = TimeSpan.FromSeconds(6))
    .ConfigurePrimaryHttpMessageHandler(() => CentralBusinessManagement.Services.ProviderTransport.Create(false));
if (providerMode.LocalMock)
    services.AddHttpClient("mock", client => client.Timeout = TimeSpan.FromSeconds(6))
        .ConfigurePrimaryHttpMessageHandler(() => CentralBusinessManagement.Services.ProviderTransport.Create(true));

var app = builder.Build();
switch (seed)
{
    case "seed-demo-admin": await DemoAdminSeeder.RunAsync(app); return;
    case "seed-nova-company-manager": await DemoCompanyManagerSeeder.RunAsync(app); return;
    case "seed-branch-manager": await DemoBranchManagerSeeder.RunAsync(app); return;
    case "seed-izmir-accountant": await DemoAccountantSeeder.RunAsync(app); return;
}

app.UseExceptionHandler(error => error.Run(async ctx =>
{
    var ex = ctx.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error?.GetBaseException();
    var status = ex is PostgresException { SqlState: "23505" or "40001" } or DbUpdateConcurrencyException ? 409 : ex is BadHttpRequestException ? 400 : 500;
    await Results.Problem(statusCode: status).ExecuteAsync(ctx);
}));
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    // Test sürücüsü, yanlışlıkla uzak veritabanına yazmadan önce bu işareti arar.
    if (providerMode.LocalMock)
        app.MapGet("/api/local-test", () => Results.NoContent());
}
else { app.UseHsts(); app.UseHttpsRedirection(); }
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers.CacheControl = "no-store";
    ctx.Response.Headers.XContentTypeOptions = "nosniff";
    // CORS açılmadığı için başka bir site bu özel başlığı form ile gönderemez.
    if (!HttpMethods.IsGet(ctx.Request.Method) && !HttpMethods.IsHead(ctx.Request.Method)
        && ctx.Request.Headers["X-CBM"] != "1") { ctx.Response.StatusCode = 403; return; }
    await next();
});
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
