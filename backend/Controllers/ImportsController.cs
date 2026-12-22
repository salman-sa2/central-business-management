using CentralBusinessManagement.Data;
using CentralBusinessManagement.Security;
using CentralBusinessManagement.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Controllers;

[ApiController, Authorize, Route("api/imports"), EnableRateLimiting("files")]
public class ImportsController(Access access, Integration service) : ControllerBase
{
    [HttpPost, RequestSizeLimit(2200000)]
    public async Task<IActionResult> Import([FromForm] Upload input, CancellationToken ct)
    {
        if (!access.Import) return Forbid();
        var target = await (from s in access.Sources.AsNoTracking()
                            join b in access.Operational on s.BranchId equals b.BranchId
                            where s.Id == input.SourceId && b.IsActive && s.Kind != "MANUAL"
                            select new { s, b.BusinessUnitId }).SingleOrDefaultAsync(ct);
        if (target == null) return Forbid();
        if (input.Type is not ("SALE" or "PURCHASE" or "EXPENSE" or "RETURN") || !target.s.Types().Contains(input.Type) || !service.Capabilities(target.s).Contains(input.Type) || input.From > input.To) return BadRequest();
        input = input with { Currency = input.Currency ?? await access.Currency(target.s.BranchId, ct) };
        return Ok(await service.Process(target.s, target.BusinessUnitId, access.Actor.UserId, input, ct));
    }

    [HttpPost("{id:long}/test")]
    public async Task<IActionResult> Test(long id, CancellationToken ct, string? type = null)
    {
        if (!access.Import) return Forbid();
        var source = await access.Sources.SingleOrDefaultAsync(s => s.Id == id && s.Kind == "API" && s.Active && access.Operational.Any(b => b.BranchId == s.BranchId), ct);
        if (source == null) return Forbid();
        var allowed = source.Types().Intersect(service.Capabilities(source));
        type ??= allowed.FirstOrDefault();
        if (type == null || !allowed.Contains(type)) return BadRequest();
        try { await service.Fetch(null, null, ct, source, type); return NoContent(); }
        catch (Exception e) when (!ct.IsCancellationRequested) { return StatusCode(502, new { code = Integration.Failure(e, true) }); }
    }
}
