using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Controllers;

[ApiController]
[Route("api/companies")]
public class CompaniesController : ControllerBase
{
    private readonly AppDbContext _db;

    public CompaniesController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<Company>>> Get(
        [FromServices] IWebHostEnvironment environment,
        CancellationToken cancellationToken)
    {
        if (!environment.IsDevelopment())
        {
            return NotFound();
        }

        var companies = await _db.Companies
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        return Ok(companies);
    }

    [HttpGet("/api/companies/{id:long}")]
    public async Task<IActionResult> GetById(
        [FromRoute] long id,
        [FromServices] IWebHostEnvironment environment,
        CancellationToken cancellationToken)
    {
        if (!environment.IsDevelopment())
        {
            return NotFound();
        }

        var company = await _db.Companies
            .AsNoTracking()
            .SingleOrDefaultAsync(item => item.CompanyId == id, cancellationToken);

        if (company is null)
        {
            return NotFound();
        }

        return Ok(company);
    }

    [HttpGet("/api/companies/{id:long}/business-units")]
    public async Task<IActionResult> GetBusinessUnits(
        [FromRoute] long id,
        [FromServices] IWebHostEnvironment environment,
        CancellationToken cancellationToken)
    {
        if (!environment.IsDevelopment())
        {
            return NotFound();
        }

        var companyExists = await _db.Companies
            .AnyAsync(company => company.CompanyId == id, cancellationToken);

        if (!companyExists)
        {
            return NotFound();
        }

        var businessUnits = await _db.BusinessUnits
            .AsNoTracking()
            .Where(unit => unit.CompanyId == id)
            .OrderBy(unit => unit.BusinessUnitId)
            .ToListAsync(cancellationToken);

        return Ok(businessUnits);
    }
}