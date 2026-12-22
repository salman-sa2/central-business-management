using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using CentralBusinessManagement.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace CentralBusinessManagement.Controllers;

[ApiController, Authorize, Route("api/accounts")]
public class AccountsController(AppDbContext db, Access access, IDataProtectionProvider provider, IPasswordHasher<User> hasher) : ControllerBase
{
    private readonly ITimeLimitedDataProtector tokens = provider.CreateProtector("CBM.Invite.v1").ToTimeLimitedDataProtector();
    public record Invitation([Required, EmailAddress, MaxLength(255)] string Email, string Role, long CompanyId, long? BranchId);
    private record Ticket(Invitation Invite, long Issuer, string IssuerRole);
    public record Registration([Required, MaxLength(3000)] string Token, [Required, MaxLength(150)] string Name, [Required, MinLength(12), MaxLength(256)] string Password);

    private async Task<bool> Allowed(Invitation invite, User actor, CancellationToken ct)
    {
        if (actor.Role!.Name != "ADMIN" && (invite.CompanyId != actor.CompanyId ||
            (actor.Role.Name != "COMPANY_MANAGER" && !(actor.Role.Name == "BRANCH_MANAGER" && invite.BranchId == actor.BranchId && invite.Role == "ACCOUNTANT")))) return false;
        if (!await db.Companies.AnyAsync(c => c.CompanyId == invite.CompanyId && c.IsActive, ct)) return false;
        if (invite.Role == "COMPANY_MANAGER") return actor.Role.Name == "ADMIN" && invite.BranchId == null
            && await db.Companies.AnyAsync(c => c.CompanyId == invite.CompanyId, ct);
        return invite.Role is "ACCOUNTANT" or "BRANCH_MANAGER" && await db.Branches.AnyAsync(b => b.IsActive &&
            b.BranchId == invite.BranchId && db.BusinessUnits.Any(u => u.IsActive && u.BusinessUnitId == b.BusinessUnitId && u.CompanyId == invite.CompanyId), ct);
    }

    [HttpPost("invite")]
    public async Task<IActionResult> Invite(Invitation input, CancellationToken ct)
    {
        if (!await Allowed(input, access.Actor, ct)) return Forbid();
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == input.Email.Trim().ToLowerInvariant(), ct)) return Conflict();
        db.Audit.Add(new AuditEvent { ActorId = access.Actor.UserId, Entity = "users", Action = "invite", CompanyId = input.CompanyId, BranchId = input.BranchId });
        await db.SaveChangesAsync(ct);
        return Ok(new { token = tokens.Protect(JsonSerializer.Serialize(new Ticket(input, access.Actor.UserId, access.Role)), TimeSpan.FromHours(24)) });
    }

    // Açık kayıt rol almaz. Davet edenin yetkisi değiştiyse eski davet reddedilir.
    [HttpPost("register"), AllowAnonymous, EnableRateLimiting("entry")]
    public async Task<IActionResult> Register(Registration input, CancellationToken ct)
    {
        Ticket ticket;
        try { ticket = JsonSerializer.Deserialize<Ticket>(tokens.Unprotect(input.Token.Trim()))!; }
        catch (Exception e) when (e is System.Security.Cryptography.CryptographicException or FormatException) { return BadRequest(); }
        var actor = await db.Users.AsNoTracking().Include(u => u.Role).SingleOrDefaultAsync(u => u.UserId == ticket.Issuer && u.IsActive, ct);
        var invite = ticket.Invite;
        if (actor == null || actor.Role!.Name != ticket.IssuerRole || !await Allowed(invite, actor, ct)) return BadRequest();
        var user = new User
        {
            Name = input.Name.Trim(),
            Email = invite.Email.Trim().ToLowerInvariant(),
            CompanyId = invite.CompanyId,
            BranchId = invite.BranchId,
            RoleId = await db.Roles.Where(r => r.Name == invite.Role).Select(r => r.RoleId).SingleAsync(ct)
        };
        user.PasswordHash = hasher.HashPassword(user, input.Password);
        db.ActorId = ticket.Issuer;
        db.AcceptingInvitation = true;
        db.Users.Add(user);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // Şube müdürü yalnız kendi şubesinin muhasebecilerini yönetir.
    private IQueryable<User> Directory => db.Users.AsNoTracking().Where(u => access.Admin ||
        (u.CompanyId == access.Actor.CompanyId && ((access.Role == "COMPANY_MANAGER" &&
        (u.Role!.Name == "BRANCH_MANAGER" || u.Role.Name == "ACCOUNTANT")) ||
        (access.Role == "BRANCH_MANAGER" && u.Role!.Name == "ACCOUNTANT" && u.BranchId == access.Actor.BranchId))));

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct, string? q = null, string? role = null, long? company = null, long? branch = null, int? page = null)
    {
        if (!access.Supervise) return Forbid();
        if (page is < 1 or > 100000 || q?.Length > 150) return BadRequest();
        var query = Directory.Where(u => (role == null || u.Role!.Name == role) &&
            (company == null || u.CompanyId == company) && (branch == null || u.BranchId == branch) &&
            (q == null || u.Name.ToLower().Contains(q.ToLower()) || u.Email.ToLower().Contains(q.ToLower())));
        var projected = query.OrderBy(u => u.Name).ThenBy(u => u.UserId).Select(u => new
        {
            u.UserId,
            u.Name,
            u.Email,
            u.CompanyId,
            u.BranchId,
            u.IsActive,
            role = u.Role!.Name,
            u.CreatedAt,
            u.UpdatedAt
        });
        if (page == null) return Ok(await projected.ToArrayAsync(ct));
        return Ok(new { count = await query.CountAsync(ct), rows = await projected.Skip((page.Value - 1) * 25).Take(25).ToListAsync(ct) });
    }

    public record Edit([Required, MaxLength(150)] string Name, bool IsActive, string Role, long? CompanyId, long? BranchId);
    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(long id, Edit input, CancellationToken ct)
    {
        if (!access.Supervise || id == access.Actor.UserId) return Forbid();
        var user = await Directory.AsTracking().Include(u => u.Role).SingleOrDefaultAsync(u => u.UserId == id, ct);
        if (user == null) return NotFound();
        if (user.Role!.Name == "ADMIN") return Forbid();
        long? company = input.CompanyId ?? user.CompanyId;
        long? branch = input.Role == "COMPANY_MANAGER" ? null : input.BranchId ?? user.BranchId;
        if (company == null || input.Role == "COMPANY_MANAGER" && input.BranchId != null) return BadRequest();
        var grant = new Invitation(user.Email, input.Role, company.Value, branch);
        if (!await Allowed(grant, access.Actor, ct)) return Forbid();
        user.CompanyId = company; user.BranchId = branch;
        if (input.Role != user.Role.Name) user.Role = await db.Roles.SingleAsync(r => r.Name == input.Role, ct);
        user.Name = input.Name.Trim(); user.IsActive = input.IsActive; user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("audit")]
    public async Task<IActionResult> History(CancellationToken ct, int page = 1, string? entity = null, long? branch = null, long? company = null)
    {
        if (!access.Supervise) return Forbid();
        if (page is < 1 or > 100000) return BadRequest();
        var query = from e in db.Audit
                    join actor in db.Users on e.ActorId equals actor.UserId
                    where (access.Admin || (e.CompanyId == access.Actor.CompanyId && (access.Manage || e.BranchId == access.Actor.BranchId)))
                        && (entity == null || e.Entity == entity) && (branch == null || e.BranchId == branch) && (company == null || e.CompanyId == company)
                    orderby e.Id descending
                    select new { e.Id, e.CompanyId, e.BranchId, e.Action, e.Entity, e.EntityId, e.Outcome, actor = actor.Name, e.OccurredAt };
        return Ok(new { count = await query.CountAsync(ct), rows = await query.Skip((page - 1) * 25).Take(25).ToArrayAsync(ct) });
    }
}
