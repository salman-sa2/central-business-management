using CentralBusinessManagement.Data;
using CentralBusinessManagement.Security;
using CentralBusinessManagement.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;


namespace CentralBusinessManagement.Controllers;

[ApiController, Authorize, Route("api/reports")]
public class ReportsController(AppDbContext db, Access access) : ControllerBase
{
    public record Filter(long? Company, long? Unit, long? Branch, long? Source, DateOnly? From, DateOnly? To,
        string? Kind, string? Q, string? Sort, string? Format, string? Lang, int Page = 1, bool Logs = false, long? Actor = null, string? Currency = null, string? Status = null, bool Print = false, string? View = null);

    [HttpGet]
    public async Task<IActionResult> Get([FromQuery] Filter f, CancellationToken ct)
    {
        if ((f.Currency != null && !Business.Valid(f.Currency)) || f.From?.Year < 1900 || f.To?.Year < 1900 || f.From > f.To || f.Page is < 1 or > 100000 || f.Q?.Length > 150 || f.Format is not (null or "csv" or "xlsx")) return BadRequest();
        if (!access.Manage && (f.Company != null || f.Unit != null) || f.Logs && !access.Import) return Forbid();
        if (f.Company != null && !await access.Companies.AnyAsync(c => c.CompanyId == f.Company, ct) ||
           f.Unit != null && !await access.Units.AnyAsync(u => u.BusinessUnitId == f.Unit && (f.Company == null || u.CompanyId == f.Company), ct)) return Forbid();
        // Sayfa ve özet aynı veritabanı görünümünü paylaşır; araya yeni aktarım giremez.
        await using var snapshot = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var scope = from b in access.Branches
                    join u in db.BusinessUnits on b.BusinessUnitId equals u.BusinessUnitId
                    join c in db.Companies on u.CompanyId equals c.CompanyId
                    where (f.Company == null || u.CompanyId == f.Company) && (f.Unit == null || u.BusinessUnitId == f.Unit) && (f.Branch == null || b.BranchId == f.Branch)
                    select new { b.BranchId, b.Name, b.BusinessUnitId, u.CompanyId, c.Currency, Company = c.Name, Unit = u.Name };
        var branches = await scope.ToDictionaryAsync(b => b.BranchId, ct);
        if (f.Branch != null && branches.Count == 0) return Forbid();
        var sources = await db.Sources.Where(s => scope.Any(b => b.BranchId == s.BranchId)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        if (f.Source != null && !sources.ContainsKey(f.Source.Value)) return Forbid();
        var start = Business.Start(f.From ?? new DateOnly(1900, 1, 1));
        var end = f.To.HasValue && f.To.Value < DateOnly.MaxValue ? Business.Start(f.To.Value.AddDays(1)) : DateTime.SpecifyKind(DateTime.MaxValue, DateTimeKind.Utc);
        string Tr(string en, string tr, string ar) => f.Lang switch { "tr" => tr, "ar" => ar, _ => en };
        string Label(string? code) => code switch
        {
            "SALE" => Tr("Sales", "Satış", "المبيعات"),
            "RETURN" => Tr("Returns", "İade", "المرتجعات"),
            "PURCHASE" => Tr("Purchases", "Alış", "المشتريات"),
            "EXPENSE" => Tr("Expenses", "Gider", "المصروفات"),
            "SUCCESS" => Tr("Successful", "Başarılı", "ناجح"),
            "FAILED" => Tr("Failed", "Başarısız", "فشل"),
            "RUNNING" => Tr("Running", "Devam ediyor", "جارٍ التنفيذ"),
            "PARTIAL_SUCCESS" => Tr("Partial", "Kısmi", "جزئي"),
            "EXCEL" => "Excel",
            "product" => Tr("Product sales", "Ürün satışları", "مبيعات المنتجات"),
            _ => code ?? "—"
        };
        var context = $"CBM · {Business.DisplayZone.Id} · {Tr("Company", "Şirket", "الشركة")} {(branches.Values.Select(b => b.CompanyId).Distinct().Count() == 1 ? branches.Values.First().Company : "—")} · {Tr("Unit", "Birim", "الوحدة")} {(branches.Values.Select(b => b.BusinessUnitId).Distinct().Count() == 1 ? branches.Values.First().Unit : "—")} · {Tr("Branch", "Şube", "الفرع")} {(branches.Count == 1 ? branches.Values.First().Name : "—")} · {Tr("Source", "Kaynak", "المصدر")} {(f.Source is long source ? sources[source] : "—")} · {f.From:yyyy-MM-dd} – {f.To:yyyy-MM-dd} · {Label(f.Kind)} · {Label(f.Status)} · {Tr("User", "Kullanıcı", "المستخدم")} {(f.Actor.HasValue ? "#" + f.Actor : "—")} · {f.Q}";
        // Sadece görülebilir hareketlere bağlı kişi adlarını sunarız; dizin yetkisi gerekmez.
        var logs = from l in db.Logs
                   join user in db.Users on l.CreatedBy equals user.UserId
                   where scope.Any(b => b.BranchId == l.BranchId) && (f.Source == null || l.SourceId == f.Source)
                       && l.Started >= start && l.Started < end && (!f.Logs || ((f.Status == null || f.Status == l.Status)
                       && (f.Kind == null || f.Kind == l.RecordType) && (f.Q == null || (l.FileName ?? "").Contains(f.Q))))
                   orderby l.Id descending
                   select new
                   {
                       l.Id,
                       l.BranchId,
                       l.SourceId,
                       l.Kind,
                       l.RecordType,
                       l.FileName,
                       l.Started,
                       l.Completed,
                       l.Status,
                       l.Total,
                       l.Successful,
                       l.Failed,
                       actor = user.Name,
                       creator = l.CreatedBy,
                       error = l.Status == "FAILED" ? Known.Contains(l.Error!) ? l.Error : "invalid" : null
                   };
        var all = f.Print || f.Format != null;
        if (f.Logs)
        {
            var filtered = logs.Where(l => f.Actor == null || l.creator == f.Actor);
            var count = await filtered.CountAsync(ct);
            if (all && count > 10000) return StatusCode(413);
            var history = await filtered.Skip(all ? 0 : (f.Page - 1) * 25).Take(all ? 10000 : 25).ToListAsync(ct);
            if (f.Format != null)
            {
                var header = Tr("Branch|Source|Method|Type|File|Started|Completed|Status|Total|Successful|Failed|User|Error code",
                    "Şube|Kaynak|Yöntem|Tür|Dosya|Başlangıç|Bitiş|Durum|Toplam|Başarılı|Başarısız|Kullanıcı|Hata kodu",
                    "الفرع|المصدر|الطريقة|النوع|الملف|البداية|النهاية|الحالة|الإجمالي|ناجح|فشل|المستخدم|رمز الخطأ").Split('|');
                return Download(f, history.Select(l => new object?[]{branches[l.BranchId].Name,sources[l.SourceId],Label(l.Kind),Label(l.RecordType),l.FileName,
                    Business.Local(l.Started),l.Completed.HasValue?Business.Local(l.Completed.Value):null,Label(l.Status),l.Total,l.Successful,l.Failed,l.actor,l.error}).Prepend(header), context);
            }
            return Ok(new { rows = history, count, actors = await logs.Select(l => new { l.creator, l.actor }).Distinct().ToListAsync(ct) });
        }
        var query = db.Database.SqlQueryRaw<Line>(Reporting.Ledger).Where(r => scope.Any(b => b.BranchId == r.BranchId)
            && (f.Source == null || r.SourceId == f.Source) && (f.From == null || r.Day >= f.From) && (f.To == null || r.Day <= f.To)
            && (f.Kind == null || (f.Kind == "product" ? r.Product != null : r.Kind == f.Kind))
            && (f.Q == null || (r.Notes ?? "").Contains(f.Q) || (r.Product ?? "").Contains(f.Q) || (r.ExternalId ?? "").Contains(f.Q)));
        // Tam metinleri yalnızca görünür satırlarda getiririz. Özetler SQL'de gün, şube,
        // ürün, tür ve para birimine göre daraltılır. Sayfa numarası toplamları değiştirmez.
        var filteredLedger = query.Where(r => f.Actor == null || r.Creator == f.Actor);
        var buckets = await filteredLedger.GroupBy(r => new { r.Day, r.BranchId, r.Product, r.Kind, r.Currency })
            .Select(g => new
            {
                g.Key.Day,
                g.Key.BranchId,
                g.Key.Product,
                g.Key.Kind,
                g.Key.Currency,
                Amount = g.Sum(r => r.Amount),
                Quantity = g.Sum(r => (long?)r.Quantity),
                Count = g.Count()
            })
            .Take(10001).ToListAsync(ct);
        if (buckets.Count > 10000) return StatusCode(413);
        var balances = buckets.GroupBy(r => r.Currency).OrderBy(g => g.Key).Select(g => new { currency = g.Key, totals = Totals.ByKind(g.Select(r => (r.Kind, r.Amount))) }).ToArray();
        var preference = branches.Count > 0 && branches.Values.Select(b => b.CompanyId).Distinct().Count() == 1 ?
            branches.Values.First().Currency : "TRY";
        var currency = f.Currency ?? (balances.Length == 0 || balances.Any(b => b.currency == preference) ? preference : balances[0].currency);
        var selected = buckets.Where(r => r.Currency == currency).ToList();
        var rowCount = selected.Sum(r => r.Count);
        if (all && rowCount > 10000) return StatusCode(413);
        var totals = balances.FirstOrDefault(b => b.currency == currency)?.totals ?? new Totals(0, 0, 0, 0);
        var details = filteredLedger.Where(r => r.Currency == currency);
        var ordered = f.Sort switch
        {
            "amount" => details.OrderByDescending(r => r.Amount),
            "oldest" => details.OrderBy(r => r.Day),
            _ => details.OrderByDescending(r => r.Day)
        };
        var rows = await ordered.ThenByDescending(r => r.Created).ThenByDescending(r => r.Id).ThenBy(r => r.Product)
            .Skip(all ? 0 : (f.Page - 1) * 25).Take(all ? 10000 : f.View == "dashboard" ? 6 : 25).ToListAsync(ct);
        if (f.Format != null)
        {
            var header = Tr("Date|Branch|Source|Type|Amount|Currency|Product|Quantity|Notes|User|Created|Updated|External ID",
                "Tarih|Şube|Kaynak|Tür|Tutar|Para birimi|Ürün|Adet|Not|Kullanıcı|Oluşturuldu|Güncellendi|Dış kimlik",
                "التاريخ|الفرع|المصدر|النوع|المبلغ|العملة|المنتج|الكمية|ملاحظات|المستخدم|الإنشاء|التحديث|المعرّف الخارجي").Split('|');
            var export = rows.Select(r => new object?[]{r.Day,branches[r.BranchId].Name,sources[r.SourceId],Label(r.Kind),r.Amount,currency,
                r.Product,r.Quantity,r.Notes,r.Actor??"—",Business.Local(r.Created),Business.Local(r.Updated),r.ExternalId}).Prepend(header);
            return Download(f, export.Concat(new object?[][]{[],[Label("SALE"),totals.Sale,currency],[Label("PURCHASE"),totals.Purchase,currency],
                [Label("EXPENSE"),totals.Expense,currency],[Label("RETURN"),totals.Return,currency],
                [Tr("Net sales","Net satış","صافي المبيعات"),totals.NetSales,currency],
                [Tr("Recorded balance","Kayıtlı bakiye","الرصيد المسجل"),totals.Balance,currency]}), context, currency);
        }
        return Ok(new
        {
            rows,
            balances,
            currency,
            actors = f.View == "dashboard" ? [] : await query.Where(r => r.Creator != null).Select(r => new { r.Creator, r.Actor }).Distinct().ToListAsync(ct),
            count = rowCount,
            totals,
            daily = selected.GroupBy(r => r.Day).OrderBy(g => g.Key).Select(g => new { day = g.Key, totals = Totals.ByKind(g.Select(r => (r.Kind, r.Amount))) }),
            comparisons = selected.GroupBy(r => r.BranchId).Select(g => new { branchId = g.Key, totals = Totals.ByKind(g.Select(r => (r.Kind, r.Amount))) }),
            products = selected.Where(r => r.Product != null).GroupBy(r => new { unit = branches[r.BranchId].BusinessUnitId, r.Product }).Select(g => new { unitId = g.Key.unit, name = g.Key.Product, amount = g.Sum(r => r.Amount), quantity = g.Sum(r => (long?)r.Quantity) }),
            recent = access.Import && f.View != "reports" ? await logs.Take(5).ToArrayAsync(ct) : []
        });
    }
    private static readonly string[] Known = ["invalid", "duplicate", "columns", "offline", "changed", "unknown", "overlap", "empty", "timeout", "storage", "badCurrency", "inactiveSource", "badResponse", "providerAuth"];
    private IActionResult Download(Filter f, IEnumerable<object?[]> rows, string context, string? currency = null) => File(Reporting.Export(rows, f.Format == "xlsx", f.Lang == "ar", currency, context),
        f.Format == "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "CBM." + f.Format);
}
