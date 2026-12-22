using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using AppUser = CentralBusinessManagement.Models.User;

namespace CentralBusinessManagement.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    AppDbContext db,
    IPasswordHasher<AppUser> passwords) : ControllerBase
{
    [HttpPost("login"), Microsoft.AspNetCore.RateLimiting.EnableRateLimiting("entry")]
    public async Task<IActionResult> Login(
        LoginRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        var account = await db.Users.AsNoTracking().SingleOrDefaultAsync(
            user => user.Email.ToLower() == email && user.IsActive, cancellationToken);

        if (account is null ||
            passwords.VerifyHashedPassword(account, account.PasswordHash, request.Password)
                == PasswordVerificationResult.Failed)
        {
            return Unauthorized();
        }

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, account.UserId.ToString()), new Claim("revision", account.UpdatedAt.Ticks.ToString())
        };

        var scheme = CookieAuthenticationDefaults.AuthenticationScheme;
        var identity = new ClaimsIdentity(claims, scheme);

        // Pasif şirket veya şube için oturum çerezi üretmeyiz.
        var principal = new ClaimsPrincipal(identity);
        var scope = HttpContext.RequestServices.GetRequiredService<CentralBusinessManagement.Security.Access>();
        if (!await scope.Load(principal, cancellationToken)) return Unauthorized();
        await HttpContext.SignInAsync(scheme, principal);
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public IActionResult Me([FromServices] CentralBusinessManagement.Security.Access access)
    {
        var account = access.Actor;
        return Ok(new { account.UserId, account.Name, account.Email, access.Role, account.CompanyId, account.BranchId });
    }

    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        // Çıkış, daha önce kopyalanmış oturumları da geçersiz kılar.
        var id = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        await db.Users.Where(x => x.UserId == id).ExecuteUpdateAsync(x => x.SetProperty(u => u.UpdatedAt, DateTime.UtcNow), HttpContext.RequestAborted);
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }
}

public sealed record LoginRequest(
    [Required, EmailAddress, MaxLength(255)] string Email,
    [Required, MaxLength(256)] string Password);
