using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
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

    // ==========================================
    // عرض فروع النشاط التجاري
    // ==========================================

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

        // نقرأ فروع النشاط المطلوب فقط.
        // نرتبها بالاسم ثم بالرقم حتى يبقى ترتيب الأسماء المتطابقة ثابتًا.
        var branches = await db.Branches
            .AsNoTracking()
            .Where(branch => branch.BusinessUnitId == businessUnitId)
            .OrderBy(branch => branch.Name)
            .ThenBy(branch => branch.BranchId)
            .ToListAsync(cancellationToken);

        return Ok(branches);
    }

    // ==========================================
    // إضافة فرع إلى النشاط التجاري
    // ==========================================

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

        // نربط الفرع بالنشاط الذي تحققنا منه.
        // نحدد حالته الافتراضية وتاريخ الإنشاء، ثم نطبق بيانات النموذج.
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

        // بعد الحفظ يحتوي السجل على رقم الفرع المنشأ في قاعدة البيانات.
        // نعيد السجل للواجهة حتى تضيفه مباشرة إلى القائمة.
        return StatusCode(StatusCodes.Status201Created, branch);
    }

    // ==========================================
    // تعديل بيانات فرع موجود
    // ==========================================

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

        // نبحث عن الفرع داخل النشاط المحدد.
        // يتتبع سياق البيانات هذا السجل حتى يحفظ التغييرات التي نطبقها عليه.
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

    // ==========================================
    // التحقق من صلاحية الوصول إلى النشاط
    // ==========================================

    private async Task<IActionResult?> CheckBusinessUnitAccessAsync(
        long companyId,
        long businessUnitId,
        CancellationToken cancellationToken)
    {
        // أولًا نستخدم فحص اليوم السادس للتحقق من صلاحية الحساب على الشركة.
        var (_, error) = await CheckAccessAsync(
            cancellationToken, companyId: companyId);

        if (error is not null)
        {
            return error;
        }

        // ثانيًا نتحقق من أن رقم النشاط الموجود في الرابط تابع لنفس الشركة.
        // يشترك العرض والإضافة والتعديل في هذا الفحص.
        var belongsToCompany = await db.BusinessUnits.AnyAsync(
            unit => unit.BusinessUnitId == businessUnitId
                && unit.CompanyId == companyId,
            cancellationToken);

        return belongsToCompany
            ? null
            : NotFound(new { message = "Bu şirkette iş birimi bulunamadı." });
    }

    // ==========================================
    // تجهيز بيانات الفرع قبل الحفظ
    // ==========================================

    private static void ApplyBranchDetails(
        Branch branch,
        SaveBusinessUnitBranchRequest request)
    {
        // نزيل المسافات المحيطة بالنص، ونحوّل الحقول الاختيارية الفارغة
        // إلى قيمة فارغة في قاعدة البيانات.
        branch.Name = request.Name.Trim();
        branch.City = string.IsNullOrWhiteSpace(request.City)
            ? null
            : request.City.Trim();
        branch.Address = string.IsNullOrWhiteSpace(request.Address)
            ? null
            : request.Address.Trim();

        // نطبق الحالة المرسلة إذا حددها المستخدم، ونسجل وقت الحفظ الحالي.
        branch.IsActive = request.IsActive ?? branch.IsActive;
        branch.UpdatedAt = DateTime.UtcNow;
    }

    // ==========================================
    // الحفظ ومعالجة تجاوز طول الحقول
    // ==========================================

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
            // إذا تجاوز النص حد الحقل في القاعدة، نرجع خطأ في بيانات الطلب
            // حتى يتمكن المستخدم من تصحيح القيمة وإعادة الحفظ.
            return BadRequest(new
            {
                message = "Şube adı, şehir veya adres alanı çok uzun."
            });
        }
    }

    // ==========================================
    // عرض حسابات الفرع
    // ==========================================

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

        // نقرأ الحسابات التابعة للشركة والفرع المختارين.
        // نعيد حقول العرض مباشرة حتى تكون الاستجابة مناسبة لقائمة المستخدمين.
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

    // ==========================================
    // إنشاء حساب مدير فرع أو محاسب
    // ==========================================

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

        // نعالج البريد بنفس طريقة تسجيل الدخول حتى تتطابق القيمة المحفوظة
        // مع القيمة التي يبحث عنها الخادم عند دخول المستخدم.
        var email = request.Email.Trim();
        var emailExists = await db.Users.AnyAsync(
            user => user.Email == email, cancellationToken);

        if (emailExists)
        {
            return Conflict(new { message = "Bu e-posta zaten kullanılıyor." });
        }

        // نأخذ الشركة والفرع من المسار الذي تحققنا منه.
        // يبدأ الحساب نشطًا إذا لم يحدد مسؤول الفرع حالته في الطلب.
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

        // نولّد القيمة التي ستُخزن في قاعدة البيانات باستخدام خدمة تسجيل الدخول.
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

    // ==========================================
    // تعديل الاسم والدور وحالة الحساب
    // ==========================================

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

        // نبحث عن الحساب برقمه داخل حسابات الفرع الذي تحققنا منه.
        // يتتبع سياق البيانات السجل حتى يحفظ التعديلات عليه.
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

        // عند فتح شاشة السجلات يقرأ الخادم دور الحساب وحالته من القاعدة.
        // لذلك تظهر صلاحيات الحساب الجديدة في الطلب التالي.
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

    // ==========================================
    // فحص صلاحية إدارة حسابات الفرع
    // ==========================================

    private async Task<IActionResult?> CheckBranchUserAccessAsync(
        long companyId,
        long businessUnitId,
        long branchId,
        CancellationToken cancellationToken)
    {
        // نعيد استخدام فحص اليوم الثامن لصلاحية الشركة وتبعية النشاط لها.
        var accessError = await CheckBusinessUnitAccessAsync(
            companyId, businessUnitId, cancellationToken);

        if (accessError is not null)
        {
            return accessError;
        }

        // نتحقق من أن رقم الفرع تابع للنشاط نفسه قبل قراءة حساباته.
        var branchExists = await db.Branches.AnyAsync(
            branch => branch.BranchId == branchId
                && branch.BusinessUnitId == businessUnitId,
            cancellationToken);

        return branchExists
            ? null
            : NotFound(new { message = "Bu iş biriminde şube bulunamadı." });
    }

    // ==========================================
    // تحديد الحسابات والأدوار التي تديرها الشاشة
    // ==========================================

    private IQueryable<User> QueryManagedBranchUsers(long companyId, long branchId)
    {
        // العرض والتعديل يعملان على حسابات مدير الفرع والمحاسب داخل الفرع المحدد.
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
        // الخادم يتحقق بنفسه من أن الدور المرسل أحد أدوار الفرع المسموح بإدارتها.
        if (roleName is not ("BRANCH_MANAGER" or "ACCOUNTANT"))
        {
            return null;
        }

        return await db.Roles.AsNoTracking().SingleOrDefaultAsync(
            role => role.Name == roleName,
            cancellationToken);
    }

    // ==========================================
    // حفظ الحساب وتجهيز الرد
    // ==========================================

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
            // القيد في القاعدة يحسم تكرار البريد حتى لو وصل طلبان في نفس الوقت.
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
        // نستخدم نفس شكل بيانات القائمة بعد الإضافة أو التعديل.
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

// ==========================================
// البيانات المستقبلة من نموذج الفرع
// ==========================================

public sealed class SaveBusinessUnitBranchRequest
{
    // اسم الفرع مطلوب عند الإضافة والتعديل.
    [Required]
    public string Name { get; init; } = string.Empty;

    public string? City { get; init; }
    public string? Address { get; init; }

    // إذا غابت الحالة عن طلب الإضافة، يبدأ الفرع نشطًا.
    // إذا غابت عن طلب التعديل، نحتفظ بالحالة الحالية في قاعدة البيانات.
    public bool? IsActive { get; init; }
}

// ==========================================
// بيانات تعديل حساب تابع لفرع
// ==========================================

public class SaveBranchUserRequest
{
    [Required]
    public string Name { get; init; } = string.Empty;

    [Required]
    public string Role { get; init; } = string.Empty;

    // عند إرسال الحالة نحفظها. عند غيابها نستخدم الحالة الحالية.
    public bool? IsActive { get; init; }
}

// ==========================================
// البيانات الإضافية عند إنشاء حساب جديد
// ==========================================

public sealed class CreateBranchUserRequest : SaveBranchUserRequest
{
    // نستخدم حدود الحقول نفسها الموجودة في نموذج تسجيل الدخول.
    [Required, EmailAddress, MaxLength(255)]
    public string Email { get; init; } = string.Empty;

    [Required, MaxLength(256)]
    public string Password { get; init; } = string.Empty;
}

// ==========================================
// بيانات المستخدم المعادة إلى الواجهة
// ==========================================

// تختار هذه البنية الحقول التي تظهر في جدول الإدارة.
public sealed record BranchUserResponse(
    long UserId,
    string Name,
    string Email,
    string Role,
    long CompanyId,
    long BranchId,
    bool IsActive
);