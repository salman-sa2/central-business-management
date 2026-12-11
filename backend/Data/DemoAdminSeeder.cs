using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using AppUser = CentralBusinessManagement.Models.User;

namespace CentralBusinessManagement.Data;

internal static class DemoAdminSeeder
{
    private const string AdminName = "Demo Admin";
    private const string AdminEmail = "admin.nova@example.test";

    internal static async Task RunAsync(WebApplication app)
    {
        // أمر إنشاء الحساب التجريبي متاح في بيئة التطوير.
        if (!app.Environment.IsDevelopment())
        {
            throw new InvalidOperationException(
                "Run the demo admin command in the Development environment.");
        }

        var password = app.Configuration["DemoAdmin:Password"];

        if (password is null || password.Length < 12 || password.Length > 256)
        {
            throw new InvalidOperationException(
                "Choose a demo admin password from 12 to 256 characters.");
        }

        // نستخدم نفس خدمة تشفير كلمات المرور المستخدمة عند تسجيل الدخول.
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AppUser>>();

        var account = new AppUser
        {
            Name = AdminName,
            Email = AdminEmail,
            PasswordHash = string.Empty
        };

        var passwordHash = hasher.HashPassword(account, password);

        // نأخذ معرّف دور الرئيس من جدول الأدوار. نطاق الرئيس يشمل كل الشركات.
        var inserted = await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO public.users
                (name, email, password_hash, "roleID", "companyID", "branchID", is_active)
            SELECT {AdminName}, {AdminEmail}, {passwordHash},
                   admin_role."roleID", NULL, NULL, TRUE
            FROM public.roles AS admin_role
            WHERE admin_role.name = 'ADMIN'
            ON CONFLICT (email) DO NOTHING;
            """);

        if (inserted == 1)
        {
            Console.WriteLine($"Demo admin created: {AdminEmail}");
            return;
        }

        // عند إعادة تشغيل الأمر، نتأكد أن البريد يعود لحساب رئيس نشط.
        var adminExists = await db.Users.AsNoTracking().AnyAsync(user =>
            user.Email == AdminEmail &&
            user.IsActive &&
            user.Role!.Name == "ADMIN" &&
            user.CompanyId == null &&
            user.BranchId == null);

        if (adminExists)
        {
            Console.WriteLine($"Demo admin already exists: {AdminEmail}");
            return;
        }

        throw new InvalidOperationException(
            "Check that the ADMIN role exists and the demo email is available.");
    }
}