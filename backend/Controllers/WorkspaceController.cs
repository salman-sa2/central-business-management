using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using CentralBusinessManagement.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace CentralBusinessManagement.Controllers;

[Authorize, ApiController, Route("api/workspace")]
public class WorkspaceController(AppDbContext db, Access access, Services.Integration integration) : ControllerBase
{
    // Ağaç yalnızca izin verilen düğümleri içerir. JSON yapılandırmasının kendisi gönderilmez.
    [HttpGet]
    public async Task<IActionResult> Tree(CancellationToken ct)
    {
        var branches = await access.Branches.AsNoTracking().OrderBy(b => b.Name).ToListAsync(ct);
        var defaults = await (from b in access.Branches
                              join u in db.BusinessUnits on b.BusinessUnitId equals u.BusinessUnitId
                              join c in db.Companies on u.CompanyId equals c.CompanyId
                              select new { b.BranchId, c.Currency, Enabled = u.IsActive && c.IsActive && b.IsActive }).ToDictionaryAsync(x => x.BranchId, ct);
        var sources = await access.Sources.AsNoTracking().Where(s => access.Import || (s.Active && s.Kind == "MANUAL")).ToListAsync(ct);
        // Kaynak başına sorgu çalıştırmak yerine son durumları tek sorguda alırız.
        var latest = await access.Sources.Select(s => new
        {
            s.Id,
            LastSuccess = db.Logs.Where(l => l.SourceId == s.Id && l.BranchId == s.BranchId && l.Status == "SUCCESS").OrderByDescending(l => l.Id).Select(l => l.Completed).FirstOrDefault(),
            Status = db.Logs.Where(l => l.SourceId == s.Id && l.BranchId == s.BranchId)
                .OrderByDescending(l => l.Id).Select(l => l.Status).FirstOrDefault()
        }).Where(x => access.Import).ToDictionaryAsync(x => x.Id, ct);
        return Ok(new
        {
            companies = access.Manage ? await access.Companies.AsNoTracking().OrderBy(c => c.Name).ToArrayAsync(ct) : [],
            units = access.Manage ? await access.Units.AsNoTracking().OrderBy(u => u.Name).ToArrayAsync(ct) : [],
            currencies = Services.Business.Currencies,
            apiDefaults = access.Manage ? integration.ServerTypes(0) : null,
            zone = Services.Business.DisplayZone.Id,
            branches = branches.Select(b => new { b.BranchId, b.BusinessUnitId, b.Name, b.City, b.Address, b.IsActive, defaults[b.BranchId].Currency, defaults[b.BranchId].Enabled }),
            sources = sources.Select(s => {
                var capabilities = integration.Capabilities(s);
                var settings = access.Manage && s.Kind == "API" ? s.Connection() : null;
                return new
                {
                    s.Id, s.BranchId, s.Name, s.Kind, s.Active, capabilities,
                    types = s.Types().Intersect(capabilities),
                    selectedTypes = settings?.Types,
                    endpoints = settings?.Endpoints?.Where(p => Services.Business.Kinds.Contains(p.Key) && Services.Integration.ValidEndpoint(p.Value))
                        .ToDictionary(p => p.Key, p => p.Value),
                    serverTypes = settings == null ? null : integration.ServerTypes(s.Id),
                    latest = latest.GetValueOrDefault(s.Id)?.Status, lastSuccess = latest.GetValueOrDefault(s.Id)?.LastSuccess
                };
            }),
            products = access.Manage ? await db.Products.AsNoTracking().Where(p => access.Units.Any(u => u.BusinessUnitId == p.UnitId)).ToArrayAsync(ct) : [],
            mappings = access.Manage ? await db.Mappings.AsNoTracking().Where(m => access.Sources.Any(s => s.Id == m.SourceId)
                && db.Products.Any(p => p.Id == m.ProductId && access.Units.Any(u => u.BusinessUnitId == p.UnitId))).ToArrayAsync(ct) : []
        });
    }

    [HttpPut("units/{id:long}")]
    public async Task<IActionResult> Unit(long id, CreateBusinessUnitRequest input, CancellationToken ct)
    {
        if (!access.Manage) return Forbid();
        var unit = await access.Units.SingleOrDefaultAsync(u => u.BusinessUnitId == id, ct);
        if (unit == null) return NotFound();
        unit.IsActive = input.IsActive ?? unit.IsActive;
        unit.Name = input.Name!.Trim(); unit.Sector = input.Sector; unit.Description = input.Description;
        unit.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    public record ProductInput(long UnitId, [Required, MaxLength(100)] string Code, [Required, MaxLength(150)] string Name,
        [MaxLength(100)] string? Category, bool Active);

    [HttpPost("products/{id:long?}")]
    public async Task<IActionResult> ProductDetails(ProductInput input, CancellationToken ct, long? id = null)
    {
        if (!access.Manage || !await access.Units.AnyAsync(u => u.BusinessUnitId == input.UnitId, ct)) return Forbid();
        var item = id == null ? new Product { UnitId = input.UnitId } :
            await db.Products.SingleOrDefaultAsync(p => p.UnitId == input.UnitId && p.Id == id, ct);
        if (item == null) return NotFound();
        if (id == null) db.Products.Add(item);
        item.Code = input.Code; item.Name = input.Name.Trim(); item.Category = input.Category;
        item.Active = input.Active; item.Updated = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(item.Id);
    }

    public record SourceInput(long BranchId, [Required, MaxLength(150)] string Name, string Kind, bool Active,
        [MinLength(1)] string[] Types, Dictionary<string, string>? Endpoints = null);

    [HttpPost("sources/{id:long?}")]
    public async Task<IActionResult> SourceDetails(SourceInput input, CancellationToken ct, long? id = null)
    {
        if (!access.Manage || !await access.Branches.AnyAsync(b => b.BranchId == input.BranchId, ct)) return Forbid();
        if (input.Kind is not ("MANUAL" or "FILE" or "API") || input.Types.Except(Services.Business.Kinds).Any()) return BadRequest();
        if (input.Endpoints != null && (input.Kind != "API" || input.Endpoints.Any(p =>
            !Services.Business.Kinds.Contains(p.Key) || !Services.Integration.ValidEndpoint(p.Value))))
            return BadRequest(new { code = "invalidEndpoint" });
        var item = id == null ? new Source { BranchId = input.BranchId, Kind = input.Kind } :
            await access.Sources.SingleOrDefaultAsync(s => s.BranchId == input.BranchId && s.Id == id, ct);
        if (item == null) return NotFound();
        if (item.Kind != input.Kind) return Conflict();
        var config = System.Text.Json.Nodes.JsonNode.Parse(item.Config)!.AsObject();
        config["Types"] = JsonSerializer.SerializeToNode(input.Types.Distinct());
        if (input.Endpoints != null) config["Endpoints"] = JsonSerializer.SerializeToNode(input.Endpoints);
        item.Config = config.ToJsonString();
        if (input.Active && input.Types.Except(integration.Capabilities(item)).Any())
            return BadRequest(new { code = "invalidEndpoint" });
        if (id == null) db.Sources.Add(item);
        item.Active = input.Active; item.Name = input.Name.Trim(); item.Updated = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(item.Id);
    }

    public record Link(long SourceId, long ProductId, [Required, MaxLength(100)] string Code);

    [HttpPost("mappings")]
    [HttpPut("mappings/{id:long}")]
    public async Task<IActionResult> Map(Link input, CancellationToken ct, long? id = null)
    {
        // Ürün ve kaynağın aynı iş birimine ait olması zorunludur.
        if (!access.Manage || !await (from s in access.Sources
                                      join b in db.Branches on s.BranchId equals b.BranchId
                                      join p in db.Products on b.BusinessUnitId equals p.UnitId
                                      where s.Active && s.Id == input.SourceId && p.Id == input.ProductId && p.Active && s.Kind != "MANUAL"
                                      select p.Id).AnyAsync(ct)) return Forbid();
        if (id.HasValue)
        {
            // Bağlantının kapsamı ve dış anahtarı değiştirilmez. Eski satışlar kendi ürün kimliğini korur.
            var mapping = await db.Mappings.SingleOrDefaultAsync(m => m.Id == id && m.SourceId == input.SourceId && m.Code == input.Code, ct);
            if (mapping == null) return NotFound();
            mapping.ProductId = input.ProductId;
            await db.SaveChangesAsync(ct);
            return NoContent();
        }
        if (await db.Mappings.AnyAsync(m => m.SourceId == input.SourceId && m.Code == input.Code, ct)) return Conflict(new { code = "mappingExists" });
        db.Mappings.Add(new Mapping { ProductId = input.ProductId, SourceId = input.SourceId, Code = input.Code });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
}
