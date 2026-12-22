using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace CentralBusinessManagement.Security;

// İstemcinin gönderdiği rolü değil, her istekte yeniden okunan hesabı kullanır.
public sealed class Access(AppDbContext db)
{
    public User Actor { get; private set; } = null!;
    public string Role => Actor.Role!.Name;
    public bool Admin => Role == "ADMIN";
    public bool Manage => Admin || Role == "COMPANY_MANAGER";
    public bool Supervise => Manage || Role == "BRANCH_MANAGER";
    public bool Import => Supervise || Role == "ACCOUNTANT";

    public async Task<bool> Load(ClaimsPrincipal principal, CancellationToken ct)
    {
        if (!long.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var id)) return false;
        var user = await db.Users.AsNoTracking().Include(x => x.Role)
            .SingleOrDefaultAsync(x => x.UserId == id && x.IsActive, ct);
        if (user == null || principal.FindFirstValue("revision") != user.UpdatedAt.Ticks.ToString()) return false;
        Actor = user;
        db.ActorId = user.UserId;
        if (!Admin && !await db.Companies.AnyAsync(c => c.CompanyId == Actor.CompanyId && c.IsActive, ct)) return false;
        return Admin || (Actor.CompanyId != null && (Role == "COMPANY_MANAGER" ||
            (Role is "BRANCH_MANAGER" or "ACCOUNTANT" && Actor.BranchId != null && await Operational.AnyAsync(ct))));
    }

    public IQueryable<Company> Companies => db.Companies.Where(x => Admin || x.CompanyId == Actor.CompanyId);
    public IQueryable<BusinessUnit> Units => db.BusinessUnits.Where(x => Admin || x.CompanyId == Actor.CompanyId);
    public IQueryable<Branch> Branches => db.Branches.Where(b =>
        Units.Any(u => u.BusinessUnitId == b.BusinessUnitId) && (Manage || b.BranchId == Actor.BranchId));
    public IQueryable<Branch> Operational => Branches.Where(b => b.IsActive && Units.Any(u => u.BusinessUnitId == b.BusinessUnitId && u.IsActive &&
        Companies.Any(c => c.CompanyId == u.CompanyId && c.IsActive)));
    public Task<string> Currency(long branchId, CancellationToken ct) => (from b in Branches
                                                                          join u in db.BusinessUnits on b.BusinessUnitId equals u.BusinessUnitId
                                                                          join c in db.Companies on u.CompanyId equals c.CompanyId
                                                                          where b.BranchId == branchId
                                                                          select c.Currency).SingleAsync(ct);
    public IQueryable<Source> Sources => db.Set<Source>().Where(s => Branches.Any(b => b.BranchId == s.BranchId));
}
