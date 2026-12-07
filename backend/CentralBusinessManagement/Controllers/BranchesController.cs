using System.Data;
using System.Security.Claims;
using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Controllers;

[ApiController]
[Authorize]
[Route("api/branches")]
public sealed class BranchesController(AppDbContext db) : ControllerBase
{
    [HttpGet("{branchId:long}")]
    public async Task<IActionResult> GetById(
        [FromRoute] long branchId,
        CancellationToken cancellationToken)
    {
        var access = await FindAllowedBranchAsync(branchId, cancellationToken);
        return access.Error ?? Ok(access.Branch);
    }

    [HttpPost("{branchId:long}/expenses")]
public Task<IActionResult> CreateExpense(
    [FromRoute] long branchId,
    [FromBody] CreateExpenseRequest request,
    CancellationToken cancellationToken)
{
    // مسار المصروفات يمرر نوع EXPENSE إلى دالة الحفظ المشتركة.
    return SaveManualRecordAsync(
        branchId, "EXPENSE", request.RecordDate, request.Amount,
        request.Notes, cancellationToken);
}

[HttpPost("{branchId:long}/financial-records")]
public async Task<IActionResult> CreateFinancialRecord(
    [FromRoute] long branchId,
    [FromBody] CreateFinancialRecordRequest request,
    CancellationToken cancellationToken)
{
    // نوحّد كتابة النوع، بحيث تتحول sale مثلًا إلى SALE.
    var recordType = request.RecordType?.Trim().ToUpperInvariant() ?? string.Empty;

    if (recordType is not ("SALE" or "PURCHASE" or "EXPENSE" or "RETURN"))
    {
        return BadRequest(new
        {
            message = "Use SALE, PURCHASE, EXPENSE, or RETURN as the record type."
        });
    }

    return await SaveManualRecordAsync(
        branchId, recordType, request.RecordDate, request.Amount,
        request.Notes, cancellationToken);
}

private async Task<IActionResult> SaveManualRecordAsync(
    long branchId,
    string recordType,
    DateOnly recordDate,
    decimal amount,
    string? notes,
    CancellationToken cancellationToken)
{
    // نتحقق أن المبلغ يناسب عمود NUMERIC(14, 2) في القاعدة.
    if (amount < 0 ||
        amount > 999_999_999_999.99m ||
        decimal.Round(amount, 2) != amount)
    {
        return BadRequest(new
        {
            message = "Use an amount from 0 to 999999999999.99 with up to two decimal places."
        });
    }

    // نجمع فحص صلاحية الفرع واختيار المصدر والحفظ في معاملة واحدة.
    await using var transaction = await db.Database.BeginTransactionAsync(
        IsolationLevel.RepeatableRead, cancellationToken);

    var access = await FindAllowedBranchAsync(branchId, cancellationToken);

    if (access.Error is not null)
    {
        return access.Error;
    }

    var branch = access.Branch!;

    if (!branch.IsActive)
    {
        return Conflict(new { message = "The branch is inactive." });
    }

    // نبحث عن مصدر إدخال يدوي نشط تابع للفرع المسموح.
    var sourceIds = await db.Database.SqlQuery<long>($"""
        SELECT "data_sourceID" AS "Value"
        FROM public.data_sources
        WHERE "branchID" = {branch.BranchId}
          AND source_type = 'MANUAL'
          AND is_active
        """)
        .Take(2)
        .ToListAsync(cancellationToken);

    if (sourceIds.Count != 1)
    {
        return Conflict(new
        {
            message = "This request needs one active manual data source for the branch."
        });
    }

    // نحفظ النوع المحدد، ونأخذ معرّف المستخدم من جلسة الدخول.
    var record = new FinancialRecord
    {
        BranchId = branch.BranchId,
        RecordDate = recordDate,
        RecordType = recordType,
        Amount = amount,
        Notes = notes?.Trim(),
        DataSourceId = sourceIds[0],
        CreatedBy = access.UserId
    };

    db.FinancialRecords.Add(record);
    await db.SaveChangesAsync(cancellationToken);
    await transaction.CommitAsync(cancellationToken);

    return StatusCode(StatusCodes.Status201Created, record);
}

[HttpGet("{branchId:long}/expenses")]
public Task<IActionResult> GetExpenses(
    [FromRoute] long branchId,
    CancellationToken cancellationToken)
{
    // نعرض المصروفات فقط في هذا المسار.
    return ListFinancialRecordsAsync(branchId, "EXPENSE", cancellationToken);
}

[HttpGet("{branchId:long}/financial-records")]
public Task<IActionResult> GetFinancialRecords(
    [FromRoute] long branchId,
    CancellationToken cancellationToken)
{
    // نعرض كل أنواع السجلات المالية للفرع.
    return ListFinancialRecordsAsync(branchId, null, cancellationToken);
}

private async Task<IActionResult> ListFinancialRecordsAsync(
    long branchId,
    string? recordType,
    CancellationToken cancellationToken)
{
    // نقرأ الصلاحية والسجلات من نفس لقطة البيانات.
    await using var transaction = await db.Database.BeginTransactionAsync(
        IsolationLevel.RepeatableRead, cancellationToken);

    var access = await FindAllowedBranchAsync(branchId, cancellationToken);

    if (access.Error is not null)
    {
        return access.Error;
    }

    var allowedBranchId = access.Branch!.BranchId;

    // نفلتر حسب الفرع، ونضيف فلتر النوع عند تحديده.
    var records = await db.FinancialRecords
        .AsNoTracking()
        .Where(record => record.BranchId == allowedBranchId &&
            (recordType == null || record.RecordType == recordType))
        .OrderByDescending(record => record.RecordDate)
        .ThenByDescending(record => record.FinancialRecordId)
        .ToListAsync(cancellationToken);

    await transaction.CommitAsync(cancellationToken);

    return Ok(records);
}

    private async Task<(BranchDetails? Branch, long UserId, IActionResult? Error)>
        FindAllowedBranchAsync(long branchId, CancellationToken cancellationToken)
    {
        if (!long.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return (null, 0, Unauthorized());
        }

        var account = await db.Users
            .AsNoTracking()
            .Where(user => user.UserId == userId && user.IsActive)
            .Select(user => new
            {
                Role = user.Role!.Name,
                user.CompanyId,
                user.BranchId
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (account is null)
        {
            return (null, userId, Unauthorized());
        }

        var branches =
            from branch in db.Branches.AsNoTracking()
            join unit in db.BusinessUnits
                on branch.BusinessUnitId equals unit.BusinessUnitId
            where branch.BranchId == branchId
            select new
            {
                branch.BranchId,
                branch.Name,
                branch.City,
                branch.Address,
                branch.IsActive,
                branch.BusinessUnitId,
                unit.CompanyId
            };

        var allowedBranches = account.Role switch
        {
            "ADMIN" => branches,
            "COMPANY_MANAGER" => branches.Where(item =>
                item.CompanyId == account.CompanyId),
            "BRANCH_MANAGER" or "ACCOUNTANT" => branches.Where(item =>
                item.CompanyId == account.CompanyId &&
                item.BranchId == account.BranchId),
            _ => null
        };

        if (allowedBranches is null)
        {
            return (null, userId, Forbid());
        }

        var result = await allowedBranches
            .Select(item => new BranchDetails(
                item.BranchId, item.Name, item.City, item.Address,
                item.IsActive, item.BusinessUnitId, item.CompanyId))
            .SingleOrDefaultAsync(cancellationToken);

        if (result is null)
        {
            IActionResult error = account.Role == "ADMIN" ? NotFound() : Forbid();
            return (null, userId, error);
        }

        return (result, userId, null);
    }

    private sealed record BranchDetails(
        long BranchId,
        string Name,
        string? City,
        string? Address,
        bool IsActive,
        long BusinessUnitId,
        long CompanyId);
}

public sealed class CreateExpenseRequest
{
    public required DateOnly RecordDate { get; init; }
    public required decimal Amount { get; init; }
    public string? Notes { get; init; }
}

public sealed class CreateFinancialRecordRequest
{
    // يختار المستخدم نوع القيد من الأنواع المالية المسموحة.
    public required string RecordType { get; init; }

    // تاريخ القيد والمبلغ مطلوبان، والملاحظة اختيارية.
    public required DateOnly RecordDate { get; init; }
    public required decimal Amount { get; init; }
    public string? Notes { get; init; }
}