using CentralBusinessManagement.Models;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Data;

public partial class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<Product> Products => Set<Product>();
    public DbSet<Source> Sources => Set<Source>();
    public DbSet<Mapping> Mappings => Set<Mapping>();
    public DbSet<Sale> Sales => Set<Sale>();
    public DbSet<ImportLog> Logs => Set<ImportLog>();
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<BusinessUnit> BusinessUnits => Set<BusinessUnit>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<FinancialRecord> FinancialRecords => Set<FinancialRecord>();


}
