using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Data;

internal static class DemoBranchManagerSeeder
{
    public static async Task RunAsync(WebApplication app)
    {
        if (!app.Environment.IsDevelopment())
        {
            throw new InvalidOperationException("This command requires Development.");
        }

        var password = app.Configuration["DemoBranchManager:Password"];

        if (string.IsNullOrWhiteSpace(password) || password.Length is < 12 or > 256)
        {
            throw new InvalidOperationException("Use a password of 12–256 characters.");
        }

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();

        var account = new User
        {
            Name = "Ankara Branch Manager",
            Email = "manager.ankara@example.test"
        };

        var hash = hasher.HashPassword(account, password);

        var inserted = await db.Database.ExecuteSqlInterpolatedAsync($"""
            WITH target AS (
                SELECT r."roleID", c."companyID", b."branchID"
                FROM public.branches AS b
                JOIN public.business_units AS u
                    ON u."business_unitID" = b."business_unitID"
                JOIN public.companies AS c
                    ON c."companyID" = u."companyID"
                CROSS JOIN public.roles AS r
                WHERE c.name = 'Nova Group'
                  AND u.name = 'Nova Furniture'
                  AND b.city = 'Ankara'
                  AND b.is_active
                  AND r.name = 'BRANCH_MANAGER'
            )
            INSERT INTO public.users
                (name, email, password_hash, "roleID", "companyID", "branchID")
            SELECT {account.Name}, {account.Email}, {hash}, "roleID", "companyID", "branchID"
            FROM target
            WHERE (SELECT count(*) FROM target) = 1
            ON CONFLICT (email) DO NOTHING
            """);

        if (inserted == 1)
        {
            Console.WriteLine($"Demo branch manager created: {account.Email}");
            return;
        }

        if (await db.Users.AnyAsync(user => user.Email == account.Email))
        {
            Console.WriteLine($"Demo email already exists: {account.Email}");
            return;
        }

        throw new InvalidOperationException(
            "Expected one active Nova Furniture branch in Ankara and the BRANCH_MANAGER role.");
    }
}
