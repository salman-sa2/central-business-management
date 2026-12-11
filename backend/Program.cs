using CentralBusinessManagement.Data;
using Microsoft.EntityFrameworkCore;
using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;


// نحدد أوامر تجهيز الحسابات قبل تمرير الوسائط إلى إعدادات التطبيق.
var seedAccountant = args is ["seed-izmir-accountant"];
var seedAdmin = args is ["seed-demo-admin"];
var seedCompanyManager = args is ["seed-nova-company-manager"];

if (seedCompanyManager)
{
    // نستهلك اسم الأمر قبل تمرير الوسائط إلى إعدادات التطبيق.
    args = Array.Empty<string>();
}

var builder = WebApplication.CreateBuilder(
    seedAccountant || seedAdmin || seedCompanyManager ? Array.Empty<string>() : args);

// Add services to the container.

builder.Services.AddControllers();
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

var connectionString = builder.Configuration.GetConnectionString("Postgres")
    ?? throw new InvalidOperationException("Configure ConnectionStrings:Postgres in User Secrets.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();

builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "Nova.Session";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Strict;
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
    });

builder.Services.AddAuthorization();

var app = builder.Build();

if (seedAdmin)
{
    await DemoAdminSeeder.RunAsync(app);
    return;
}

if (seedCompanyManager)
{
    // نشغّل إنشاء الحساب ثم ننهي الأمر.
    await DemoCompanyManagerSeeder.RunAsync(app);
    return;
}

if (seedAccountant)
{
    await DemoAccountantSeeder.RunAsync(app);
    return;
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseAuthentication();

app.UseAuthorization();

app.MapControllers();

app.Run();
