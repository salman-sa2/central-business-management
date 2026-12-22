using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Data;

internal static class DemoCompanyManagerSeeder
{
    public static async Task RunAsync(WebApplication app)
    {
        const string email = "manager.nova-demo@example.test";
        const string companyName = "Nova Group";

        var password = app.Configuration["DemoCompanyManager:Password"];
        if (!app.Environment.IsDevelopment() || string.IsNullOrWhiteSpace(password) || password.Length is < 12 or > 256)
        {
            throw new InvalidOperationException("Set DemoCompanyManager__Password first.");
        }

        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();

        if (await db.Users.AnyAsync(user => user.Email == email))
        {
            Console.WriteLine($"Account already exists: {email}");
            return;
        }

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
            BranchId = null,
            IsActive = true,
            CreatedAt = now,
            UpdatedAt = now,
            PasswordHash = string.Empty
        };

        manager.PasswordHash = hasher.HashPassword(manager, password);
        db.Users.Add(manager);
        await db.SaveChangesAsync();

        Console.WriteLine($"Created {email} for company {company.CompanyId}.");
    }
}
