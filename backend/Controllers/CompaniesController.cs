using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Controllers;

[ApiController]
[Authorize]
[Route("api/companies")]
public sealed class CompaniesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var (account, error) = await CheckAccessAsync(cancellationToken);
        if (error is not null)
        {
            return error;
        }

        // الرئيس يرى كل الشركات. مدير الشركة يرى الشركة المرتبط بها.
        var query = db.Companies.AsNoTracking();

        if (account!.Role == "COMPANY_MANAGER")
        {
            var companyId = account.CompanyId;
            query = query.Where(company => company.CompanyId == companyId);
        }

        var companies = await query
            .OrderBy(company => company.CompanyId)
            .ToListAsync(cancellationToken);

        return Ok(companies);
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var (_, error) = await CheckAccessAsync(cancellationToken, companyId: id);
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
        // نتحقق من نطاق الشركة قبل قراءة الأنشطة التابعة لها.
        var (_, error) = await CheckAccessAsync(cancellationToken, companyId: id);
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
    // نستخدم نفس فحص الصلاحية الموجود في طلب عرض الأنشطة.
    var (_, error) = await CheckAccessAsync(cancellationToken, companyId: id);
    if (error is not null)
    {
        return error;
    }

    // نتأكد أن الشركة الموجودة في الرابط موجودة في قاعدة البيانات.
    var companyExists = await db.Companies.AnyAsync(
        company => company.CompanyId == id,
        cancellationToken);

    if (!companyExists)
    {
        return NotFound();
    }

    // الاسم لازم يحتوي على نص بعد إزالة المسافات.
    var name = request.Name?.Trim();
    if (string.IsNullOrWhiteSpace(name))
    {
        return BadRequest(new { message = "Business unit name is required." });
    }

    var now = DateTime.UtcNow;
    var unit = new BusinessUnit
    {
        CompanyId = id, // نربط النشاط بالشركة اللي فحصنا صلاحيتها.
        Name = name,
        Sector = request.Sector?.Trim() ?? string.Empty,
        Description = request.Description?.Trim(),
        CreatedAt = now,
        UpdatedAt = now
    };

    // نحفظ النشاط ثم نرسل السجل الناتج بحالة 201 Created.
    db.BusinessUnits.Add(unit);
    await db.SaveChangesAsync(cancellationToken);

    return StatusCode(StatusCodes.Status201Created, unit);
}

    [HttpPost]
    public async Task<IActionResult> Create(
        SaveCompanyRequest request, CancellationToken cancellationToken)
    {
        var (_, error) = await CheckAccessAsync(cancellationToken, adminOnly: true);
        if (error is not null)
        {
            return error;
        }

        // الخادم يضبط التواريخ، وقاعدة البيانات تولّد معرّف الشركة.
        var now = DateTime.UtcNow;
        var company = new Company
        {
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
        var (_, error) = await CheckAccessAsync(cancellationToken, adminOnly: true);
        if (error is not null)
        {
            return error;
        }

        // نحمّل السجل للكتابة حتى يتتبع EF Core التغييرات ويحفظها.
        var company = await db.Companies
            .SingleOrDefaultAsync(company => company.CompanyId == id, cancellationToken);

        if (company is null)
        {
            return NotFound();
        }

        company.Name = request.Name.Trim();
        company.Description = request.Description?.Trim();
        company.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(cancellationToken);

        return Ok(company);
    }

    private async Task<(CompanyAccount? Account, IActionResult? Error)> CheckAccessAsync(
        CancellationToken cancellationToken, long? companyId = null, bool adminOnly = false)
    {
        // نأخذ معرّف المستخدم من جلسة الدخول، ثم نقرأ دوره ونطاقه من القاعدة.
        if (!long.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return (null, Unauthorized());
        }

        var account = await db.Users.AsNoTracking()
            .Where(user => user.UserId == userId && user.IsActive)
            .Select(user => new CompanyAccount(user.Role!.Name, user.CompanyId))
            .SingleOrDefaultAsync(cancellationToken);

        if (account is null)
        {
            return (null, Unauthorized());
        }

        if (account.Role == "ADMIN")
        {
            return (account, null);
        }

        // طلب القائمة سيُفلتر بالشركة. طلب شركة محددة يجب أن يطابق نطاق المدير.
        if (!adminOnly &&
            account.Role == "COMPANY_MANAGER" &&
            account.CompanyId is not null &&
            (companyId is null || account.CompanyId == companyId))
        {
            return (account, null);
        }

        return (null, Forbid());
    }

    private sealed record CompanyAccount(string Role, long? CompanyId);
}

public sealed class SaveCompanyRequest
{
    // هذا هو شكل البيانات التي يرسلها نموذج إضافة الشركة أو تعديلها.
    [Required]
    [StringLength(150)]
    public string Name { get; init; } = string.Empty;

    public string? Description { get; init; }
}

// بيانات النشاط التي يرسلها العميل. رقم الشركة يأتي من الرابط.
public sealed record CreateBusinessUnitRequest(
    string? Name,
    string? Sector,
    string? Description);