using System.ComponentModel.DataAnnotations;
using CentralBusinessManagement.Security;
using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;

namespace CentralBusinessManagement.Controllers;

[ApiController]
[Authorize]
[Route("api/companies")]
public sealed class CompaniesController(AppDbContext db, Access access) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        if (!access.Manage) return Forbid();
        var companies = await access.Companies.AsNoTracking()
            .OrderBy(company => company.CompanyId)
            .ToListAsync(cancellationToken);

        return Ok(companies);
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var error = CheckAccess(id);
        if (error is not null)
        {
            return error;
        }

        var company = await db.Companies.AsNoTracking()
            .SingleOrDefaultAsync(company => company.CompanyId == id, cancellationToken);

        return company is null ? NotFound() : Ok(company);
    }

    [HttpGet("{id:long}/business-units")]
    public async Task<IActionResult> GetBusinessUnits(long id, CancellationToken cancellationToken)
    {

        var error = CheckAccess(id);
        if (error is not null)
        {
            return error;
        }

        var exists = await db.Companies
            .AnyAsync(company => company.CompanyId == id, cancellationToken);

        if (!exists)
        {
            return NotFound();
        }

        var units = await db.BusinessUnits.AsNoTracking()
            .Where(unit => unit.CompanyId == id)
            .OrderBy(unit => unit.Name)
            .ToListAsync(cancellationToken);

        return Ok(units);
    }

    [HttpPost("{id:long}/business-units")]
    public async Task<IActionResult> CreateBusinessUnit(
        long id,
        [FromBody] CreateBusinessUnitRequest request,
        CancellationToken cancellationToken)
    {

        var error = CheckAccess(id);
        if (error is not null)
        {
            return error;
        }

        var companyExists = await db.Companies.AnyAsync(
            company => company.CompanyId == id,
            cancellationToken);

        if (!companyExists)
        {
            return NotFound();
        }

        var name = request.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return BadRequest(new { message = "Business unit name is required." });
        }

        var now = DateTime.UtcNow;
        var unit = new BusinessUnit
        {
            IsActive = request.IsActive ?? true,
            CompanyId = id,
            Name = name,
            Sector = request.Sector?.Trim() ?? string.Empty,
            Description = request.Description?.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };

        db.BusinessUnits.Add(unit);
        await db.SaveChangesAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, unit);
    }

    [HttpGet("{id:long}/business-units/{businessUnitId:long}/branches")]
    public async Task<IActionResult> GetBusinessUnitBranches(
        long id,
        long businessUnitId,
        CancellationToken cancellationToken)
    {
        var accessError = await CheckBusinessUnitAccessAsync(
            id, businessUnitId, cancellationToken);

        if (accessError is not null)
        {
            return accessError;
        }

        var branches = await db.Branches
                .AsNoTracking()
                .Where(branch => branch.BusinessUnitId == businessUnitId)
                .OrderBy(branch => branch.Name)
                .ThenBy(branch => branch.BranchId)
                .ToListAsync(cancellationToken);

        return Ok(branches);
    }

    [HttpPost("{id:long}/business-units/{businessUnitId:long}/branches")]
    public async Task<IActionResult> CreateBusinessUnitBranch(
        long id,
        long businessUnitId,
        [FromBody] SaveBusinessUnitBranchRequest request,
        CancellationToken cancellationToken)
    {
        var accessError = await CheckBusinessUnitAccessAsync(
            id, businessUnitId, cancellationToken);

        if (accessError is not null)
        {
            return accessError;
        }

        var branch = new Branch
        {
            BusinessUnitId = businessUnitId,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        ApplyBranchDetails(branch, request);
        db.Branches.Add(branch);

        var saveError = await SaveBranchChangesAsync(cancellationToken);
        if (saveError is not null)
        {
            return saveError;
        }

        return StatusCode(StatusCodes.Status201Created, branch);
    }

    [HttpPut("{id:long}/business-units/{businessUnitId:long}/branches/{branchId:long}")]
    public async Task<IActionResult> UpdateBusinessUnitBranch(
        long id,
        long businessUnitId,
        long branchId,
        [FromBody] SaveBusinessUnitBranchRequest request,
        CancellationToken cancellationToken)
    {
        var accessError = await CheckBusinessUnitAccessAsync(
            id, businessUnitId, cancellationToken);

        if (accessError is not null)
        {
            return accessError;
        }

        var branch = await db.Branches.SingleOrDefaultAsync(
                branch => branch.BranchId == branchId
                    && branch.BusinessUnitId == businessUnitId,
                cancellationToken);

        if (branch is null)
        {
            return NotFound(new { message = "Şube bulunamadı." });
        }

        ApplyBranchDetails(branch, request);

        var saveError = await SaveBranchChangesAsync(cancellationToken);
        if (saveError is not null)
        {
            return saveError;
        }

        return Ok(branch);
    }

    private async Task<IActionResult?> CheckBusinessUnitAccessAsync(
        long companyId,
        long businessUnitId,
        CancellationToken cancellationToken)
    {

        var error = CheckAccess(companyId);

        if (error is not null)
        {
            return error;
        }

        var belongsToCompany = await db.BusinessUnits.AnyAsync(
                unit => unit.BusinessUnitId == businessUnitId
                    && unit.CompanyId == companyId,
                cancellationToken);

        return belongsToCompany
            ? null
            : NotFound(new { message = "Bu şirkette iş birimi bulunamadı." });
    }

    private static void ApplyBranchDetails(
        Branch branch,
        SaveBusinessUnitBranchRequest request)
    {

        branch.Name = request.Name.Trim();
        branch.City = string.IsNullOrWhiteSpace(request.City)
            ? null
            : request.City.Trim();
        branch.Address = string.IsNullOrWhiteSpace(request.Address)
            ? null
            : request.Address.Trim();

        branch.IsActive = request.IsActive ?? branch.IsActive;
        branch.UpdatedAt = DateTime.UtcNow;
    }

    private async Task<IActionResult?> SaveBranchChangesAsync(
        CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return null;
        }
        catch (DbUpdateException exception) when (
            exception.InnerException is Npgsql.PostgresException
            {
                SqlState: Npgsql.PostgresErrorCodes.StringDataRightTruncation
            })
        {

            return BadRequest(new
            {
                message = "Şube adı, şehir veya adres alanı çok uzun."
            });
        }
    }

    [HttpGet("{id:long}/business-units/{businessUnitId:long}/branches/{branchId:long}/users")]
    public async Task<IActionResult> GetBranchUsers(
        long id,
        long businessUnitId,
        long branchId,
        CancellationToken cancellationToken)
    {
        var accessError = await CheckBranchUserAccessAsync(
            id, businessUnitId, branchId, cancellationToken);

        if (accessError is not null)
        {
            return accessError;
        }

        var users = await QueryManagedBranchUsers(id, branchId)
                .AsNoTracking()
                .OrderBy(user => user.Name)
                .ThenBy(user => user.UserId)
                .Select(user => new BranchUserResponse(
                    user.UserId,
                    user.Name,
                    user.Email,
                    user.Role!.Name,
                    id,
                    branchId,
                    user.IsActive))
                .ToListAsync(cancellationToken);

        return Ok(users);
    }

    [HttpPost("{id:long}/business-units/{businessUnitId:long}/branches/{branchId:long}/users")]
    public async Task<IActionResult> CreateBranchUser(
        long id,
        long businessUnitId,
        long branchId,
        [FromBody] CreateBranchUserRequest request,
        [FromServices] IPasswordHasher<User> passwordHasher,
        CancellationToken cancellationToken)
    {
        var accessError = await CheckBranchUserAccessAsync(
            id, businessUnitId, branchId, cancellationToken);

        if (accessError is not null)
        {
            return accessError;
        }

        var role = await FindManagedBranchRoleAsync(request.Role, cancellationToken);
        if (role is null)
        {
            return BadRequest(new
            {
                message = "Şube müdürü veya muhasebeci rolünü seçin."
            });
        }

        var email = request.Email.Trim().ToLowerInvariant();
        var emailExists = await db.Users.AnyAsync(
            user => user.Email.ToLower() == email, cancellationToken);

        if (emailExists)
        {
            return Conflict(new { message = "Bu e-posta zaten kullanılıyor." });
        }

        var now = DateTime.UtcNow;
        var user = new User
        {
            Name = request.Name.Trim(),
            Email = email,
            RoleId = role.RoleId,
            CompanyId = id,
            BranchId = branchId,
            IsActive = request.IsActive ?? true,
            CreatedAt = now,
            UpdatedAt = now,
            PasswordHash = string.Empty
        };

        user.PasswordHash = passwordHasher.HashPassword(user, request.Password);

        db.Users.Add(user);
        var saveError = await SaveBranchUserChangesAsync(cancellationToken);

        if (saveError is not null)
        {
            return saveError;
        }

        return StatusCode(
            StatusCodes.Status201Created,
            ToBranchUserResponse(user, role.Name, id, branchId));
    }

    [HttpPut("{id:long}/business-units/{businessUnitId:long}/branches/{branchId:long}/users/{userId:long}")]
    public async Task<IActionResult> UpdateBranchUser(
        long id,
        long businessUnitId,
        long branchId,
        long userId,
        [FromBody] SaveBranchUserRequest request,
        CancellationToken cancellationToken)
    {
        var accessError = await CheckBranchUserAccessAsync(
            id, businessUnitId, branchId, cancellationToken);

        if (accessError is not null)
        {
            return accessError;
        }

        var user = await QueryManagedBranchUsers(id, branchId)
                .SingleOrDefaultAsync(account => account.UserId == userId, cancellationToken);

        if (user is null)
        {
            return NotFound(new { message = "Bu şubede kullanıcı bulunamadı." });
        }

        var role = await FindManagedBranchRoleAsync(request.Role, cancellationToken);
        if (role is null)
        {
            return BadRequest(new
            {
                message = "Şube müdürü veya muhasebeci rolünü seçin."
            });
        }

        user.Name = request.Name.Trim();
        user.RoleId = role.RoleId;
        user.IsActive = request.IsActive ?? user.IsActive;
        user.UpdatedAt = DateTime.UtcNow;

        var saveError = await SaveBranchUserChangesAsync(cancellationToken);
        if (saveError is not null)
        {
            return saveError;
        }

        return Ok(ToBranchUserResponse(user, role.Name, id, branchId));
    }

    private async Task<IActionResult?> CheckBranchUserAccessAsync(
        long companyId,
        long businessUnitId,
        long branchId,
        CancellationToken cancellationToken)
    {

        var accessError = await CheckBusinessUnitAccessAsync(
            companyId, businessUnitId, cancellationToken);

        if (accessError is not null)
        {
            return accessError;
        }

        var branchExists = await access.Operational.AnyAsync(
            branch => branch.BranchId == branchId
                && branch.BusinessUnitId == businessUnitId,
            cancellationToken);

        return branchExists
            ? null
            : NotFound(new { message = "Bu iş biriminde şube bulunamadı." });
    }

    private IQueryable<User> QueryManagedBranchUsers(long companyId, long branchId)
    {

        return db.Users.Where(user =>
            user.CompanyId == companyId
            && user.BranchId == branchId
            && user.Role != null
            && (user.Role.Name == "BRANCH_MANAGER" || user.Role.Name == "ACCOUNTANT"));
    }

    private async Task<Role?> FindManagedBranchRoleAsync(
        string roleName,
        CancellationToken cancellationToken)
    {

        if (roleName is not ("BRANCH_MANAGER" or "ACCOUNTANT"))
        {
            return null;
        }

        return await db.Roles.AsNoTracking().SingleOrDefaultAsync(
            role => role.Name == roleName,
            cancellationToken);
    }

    private async Task<IActionResult?> SaveBranchUserChangesAsync(
        CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return null;
        }
        catch (DbUpdateException exception) when (
            exception.InnerException is Npgsql.PostgresException
            {
                SqlState: Npgsql.PostgresErrorCodes.UniqueViolation
            })
        {

            return Conflict(new { message = "Bu e-posta zaten kullanılıyor." });
        }
        catch (DbUpdateException exception) when (
            exception.InnerException is Npgsql.PostgresException
            {
                SqlState: Npgsql.PostgresErrorCodes.StringDataRightTruncation
            })
        {
            return BadRequest(new { message = "Ad veya e-posta alanı çok uzun." });
        }
    }

    private static BranchUserResponse ToBranchUserResponse(
        User user,
        string role,
        long companyId,
        long branchId)
    {

        return new BranchUserResponse(
            user.UserId,
            user.Name,
            user.Email,
            role,
            companyId,
            branchId,
            user.IsActive);
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        SaveCompanyRequest request, CancellationToken cancellationToken)
    {
        if (request.Currency != null && !Services.Business.Valid(request.Currency)) return BadRequest(new { code = "badCurrency" });
        var error = access.Admin ? null : Forbid();
        if (error is not null)
        {
            return error;
        }

        var now = DateTime.UtcNow;
        var company = new Company
        {
            Currency = request.Currency ?? "TRY",
            IsActive = request.IsActive ?? true,
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };

        db.Companies.Add(company);
        await db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = company.CompanyId }, company);
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(
        long id, SaveCompanyRequest request, CancellationToken cancellationToken)
    {
        if (request.Currency != null && !Services.Business.Valid(request.Currency)) return BadRequest(new { code = "badCurrency" });
        var error = access.Admin ? null : Forbid();
        if (error is not null)
        {
            return error;
        }

        var company = await db.Companies
            .SingleOrDefaultAsync(company => company.CompanyId == id, cancellationToken);

        if (company is null)
        {
            return NotFound();
        }

        company.Currency = request.Currency ?? company.Currency;
        company.IsActive = request.IsActive ?? company.IsActive;
        company.Name = request.Name.Trim();
        company.Description = request.Description?.Trim();
        company.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(cancellationToken);

        return Ok(company);
    }

    // Şirket yöneticisi yalnız kendi şirketi içinde işlem yapabilir.

    private IActionResult? CheckAccess(long companyId) =>
        access.Admin || (access.Manage && companyId == access.Actor.CompanyId) ? null : Forbid();
}

public sealed class SaveCompanyRequest
{
    public bool? IsActive { get; init; }
    public string? Currency { get; init; }

    [Required]

    [MaxLength(150)] public string Name { get; init; } = string.Empty;

    [MaxLength(1000)] public string? Description { get; init; }
}

public sealed record CreateBusinessUnitRequest(
    [Required, MaxLength(150)] string? Name,
    [MaxLength(100)] string? Sector,
    [MaxLength(1000)] string? Description, bool? IsActive = null);

public sealed class SaveBusinessUnitBranchRequest
{

    [Required]
    [MaxLength(150)] public string Name { get; init; } = string.Empty;

    [MaxLength(100)] public string? City { get; init; }
    [MaxLength(500)] public string? Address { get; init; }

    public bool? IsActive { get; init; }
}

public class SaveBranchUserRequest
{
    [Required]
    [MaxLength(150)] public string Name { get; init; } = string.Empty;

    [Required]
    public string Role { get; init; } = string.Empty;

    public bool? IsActive { get; init; }
}

public sealed class CreateBranchUserRequest : SaveBranchUserRequest
{

    [Required, EmailAddress, MaxLength(255)]
    public string Email { get; init; } = string.Empty;

    [Required, MinLength(12), MaxLength(256)]
    public string Password { get; init; } = string.Empty;
}

public sealed record BranchUserResponse(
long UserId,
string Name,
string Email,
string Role,
long CompanyId,
long BranchId,
bool IsActive
);
