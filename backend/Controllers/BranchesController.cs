using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using CentralBusinessManagement.Security;
using CentralBusinessManagement.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace CentralBusinessManagement.Controllers;

[ApiController, Authorize, Route("api/branches/{branchId:long}")]
public sealed class BranchesController(AppDbContext db, Access access) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetById(long branchId, CancellationToken ct)
    {
        var branch = await (from b in access.Branches
                            join u in db.BusinessUnits on b.BusinessUnitId equals u.BusinessUnitId
                            where b.BranchId == branchId
                            select new { b.BranchId, b.Name, b.City, b.Address, b.IsActive, b.BusinessUnitId, u.CompanyId }).SingleOrDefaultAsync(ct);
        return branch == null ? Forbid() : Ok(branch);
    }

    public record Entry(DateOnly RecordDate, [Required] decimal? Amount, [MaxLength(1000)] string? Notes, string? RecordType, long? DataSourceId, Guid? RequestId, string? Currency = null);
    [HttpPost("expenses")]
    public Task<IActionResult> Expense(long branchId, Entry input, CancellationToken ct) => Save(branchId, input with { RecordType = "EXPENSE" }, ct);

    [HttpPost("financial-records")]
    public async Task<IActionResult> Save(long branchId, Entry input, CancellationToken ct)
    {
        if (input.Amount == null || input.RecordType is not ("SALE" or "PURCHASE" or "EXPENSE" or "RETURN") ||
            input.RecordDate.Year < 1900 || input.RecordDate > Normalizer.Today || input.Amount is < 0 or > 999999999999.99m ||
            decimal.Round(input.Amount.Value, 2) != input.Amount) return BadRequest();
        if (!await access.Operational.AnyAsync(b => b.BranchId == branchId, ct)) return Forbid();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock({branchId})", ct);
        var sources = await access.Sources.AsNoTracking().Where(s => s.BranchId == branchId && s.Active && s.Kind == "MANUAL" &&
            (input.DataSourceId == null || s.Id == input.DataSourceId)).ToListAsync(ct);
        var allowed = sources.Where(s => s.Types().Contains(input.RecordType)).ToList();
        if (allowed.Count != 1) return Conflict(new { code = "inactiveSource" });
        var source = allowed[0].Id;
        var currency = input.Currency ?? await access.Currency(branchId, ct);
        if (!Business.Valid(currency)) return BadRequest(new { code = "badCurrency" });
        // Ayrıntılı satış ile aynı güne ait toplam satış birlikte kaydedilmez.
        if (input.RecordType == "SALE")
        {
            var start = Normalizer.Midnight(input.RecordDate);
            if (await db.Sales.AnyAsync(s => s.BranchId == branchId && s.Currency == currency && s.Date >= start && s.Date < start.AddDays(1), ct) ||
                await db.FinancialRecords.AnyAsync(r => r.BranchId == branchId && r.Currency == currency && r.RecordDate == input.RecordDate &&
                    r.VoidAt == null && r.RecordType == "SALE" && r.DataSourceId != source, ct)) return Conflict(new { code = "overlap" });
        }
        var item = new FinancialRecord
        {
            BranchId = branchId,
            RecordDate = input.RecordDate,
            RecordType = input.RecordType,
            Amount = input.Amount.Value,
            Currency = currency,
            Notes = input.Notes,
            DataSourceId = source,
            CreatedBy = access.Actor.UserId,
            ExternalId = input.RequestId?.ToString()
        };
        db.Add(item);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return StatusCode(201, item);
    }

    public record Correction([Required, MaxLength(500)] string Reason);
    [HttpPost("financial-records/{id:long}/void")]
    public async Task<IActionResult> Void(long branchId, long id, Correction input, CancellationToken ct)
    {
        // İptal, orijinal tutarı ve notu değiştirmez. İçe aktarılan kayıtlar burada düzeltilemez.
        var record = await db.FinancialRecords.Where(r => r.FinancialRecordId == id && r.BranchId == branchId &&
            access.Operational.Any(b => b.BranchId == branchId) && r.VoidAt == null && r.LogId == null &&
            (access.Supervise || r.CreatedBy == access.Actor.UserId) && db.Sources.Any(s => s.Id == r.DataSourceId && s.Kind == "MANUAL"))
            .SingleOrDefaultAsync(ct);
        if (record == null) return NotFound();
        record.VoidAt = record.UpdatedAt = DateTime.UtcNow;
        record.VoidBy = access.Actor.UserId; record.VoidReason = input.Reason;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("expenses")]
    public Task<IActionResult> Expenses(long branchId, CancellationToken ct) => List(branchId, ct, "EXPENSE");

    [HttpGet("financial-records")]
    public async Task<IActionResult> List(long branchId, CancellationToken ct, string? type = null, int page = 1)
    {
        if (!await access.Branches.AnyAsync(b => b.BranchId == branchId, ct)) return Forbid();
        if (page is < 1 or > 1000000) return BadRequest();
        return Ok(await db.FinancialRecords.AsNoTracking().Where(r => r.BranchId == branchId && (type == null || r.RecordType == type))
            .OrderByDescending(r => r.RecordDate).ThenByDescending(r => r.FinancialRecordId).Skip((page - 1) * 100).Take(100).ToListAsync(ct));
    }
}
