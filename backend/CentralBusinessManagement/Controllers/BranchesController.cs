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
    public async Task<IActionResult> CreateExpense(
        [FromRoute] long branchId,
        [FromBody] CreateExpenseRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Amount < 0 ||
            request.Amount > 999_999_999_999.99m ||
            decimal.Round(request.Amount, 2) != request.Amount)
        {
            return BadRequest(new
            {
                message = "Use an amount from 0 to 999999999999.99 with up to two decimal places."
            });
        }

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

        var expense = new FinancialRecord
        {
            BranchId = branch.BranchId,
            RecordDate = request.RecordDate,
            RecordType = "EXPENSE",
            Amount = request.Amount,
            Notes = request.Notes?.Trim(),
            DataSourceId = sourceIds[0],
            CreatedBy = access.UserId
        };

        db.FinancialRecords.Add(expense);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, expense);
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