using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Data;

internal static class DemoCompanyManagerSeeder
{
    public static async Task RunAsync(WebApplication app)
    {
        const string email = "manager.nova-demo@example.test";
        const string companyName = "Nova Day 6 Demo";

        // نقرأ كلمة المرور من إعداد مؤقت وقت تشغيل الأمر.
        var password = app.Configuration["DemoCompanyManager:Password"];
        if (string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException("Set DemoCompanyManager__Password first.");
        }

        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();

        // نبحث بالبريد حتى تقدر تشغّل الأمر مرة ثانية بدون تكرار الحساب.
        if (await db.Users.AnyAsync(user => user.Email == email))
        {
            Console.WriteLine($"Account already exists: {email}");
            return;
        }

        // نقرأ رقم الدور ورقم الشركة من قاعدة البيانات.
        var role = await db.Roles.SingleOrDefaultAsync(role => role.Name == "COMPANY_MANAGER")
            ?? throw new InvalidOperationException("Role COMPANY_MANAGER was not found.");

        var company = await db.Companies.SingleOrDefaultAsync(company => company.Name == companyName)
            ?? throw new InvalidOperationException($"Company '{companyName}' was not found.");

        var now = DateTime.UtcNow;
        var manager = new User
        {
            Name = "Nova Demo Manager",
            Email = email,
            RoleId = role.RoleId,
            CompanyId = company.CompanyId,
            BranchId = null, // نطاق مدير الشركة يشمل الشركة كاملة.
            IsActive = true,
            CreatedAt = now,
            UpdatedAt = now,
            PasswordHash = string.Empty
        };

        // نحسب الهاش قبل حفظ الحساب في PostgreSQL.
        manager.PasswordHash = hasher.HashPassword(manager, password);
        db.Users.Add(manager);
        await db.SaveChangesAsync();

        Console.WriteLine($"Created {email} for company {company.CompanyId}.");
    }
}