using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using CentralBusinessManagement.Data;
using CentralBusinessManagement.Models;
using Microsoft.EntityFrameworkCore;

namespace CentralBusinessManagement.Services;

public record Upload(long SourceId, string Type, IFormFile? File, string? Sheet, string? Encoding, string? Mapping, string? Confirm, DateOnly? From, DateOnly? To, string? Currency = null);
public record Issue(int Row, string Code, string? Reference = null);

public partial class Integration(AppDbContext db, IHttpClientFactory clients, ProviderMode mode, IConfiguration config)
{
    public static string Failure(Exception e, bool api) => e switch
    {
        HttpRequestException { StatusCode: System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden } => "providerAuth",
        TaskCanceledException => "timeout",
        HttpRequestException => "offline",
        DbUpdateException { InnerException: Npgsql.PostgresException { SqlState: "23505" } } => "duplicate",
        DbUpdateException => "storage",
        _ => api ? "badResponse" : "invalid"
    };
    public async Task<object> Process(Source source, long unitId, long userId, Upload input, CancellationToken ct)
    {
        var api = source.Kind == "API";
        var excel = string.Equals(Path.GetExtension(input.File?.FileName), ".xlsx", StringComparison.OrdinalIgnoreCase);
        var log = new ImportLog
        {
            BranchId = source.BranchId,
            SourceId = source.Id,
            CreatedBy = userId,
            RecordType = input.Type,
            Kind = api ? "API" : excel ? "EXCEL" : "CSV",
            FileName = api ? $"API · {source.Id}" : Path.GetFileName(input.File?.FileName) is string n ? n[..Math.Min(200, n.Length)] : null
        };
        var commit = input.Confirm != null;
        List<Issue> issues = [];
        async Task Failed(string code)
        {
            db.ChangeTracker.Clear();
            log.Id = 0; log.Successful = 0; log.Status = "FAILED"; log.Failed = log.Total; log.Completed = DateTime.UtcNow; log.Error = code;
            db.Logs.Add(log);
            await db.SaveChangesAsync(CancellationToken.None);
        }
        try
        {
            Table table;
            if (!source.Active) { await Failed("inactiveSource"); return new { issues = new[] { new Issue(0, "inactiveSource") } }; }
            if (api) table = await Fetch(input.From, input.To, ct, source, input.Type);
            else
            {
                if (input.File == null || input.File.Length is 0 or > 2_000_000 ||
                    (!excel && !input.File.FileName.EndsWith(".csv", StringComparison.OrdinalIgnoreCase))) throw new InvalidDataException();
                using var stream = input.File.OpenReadStream();
                table = Tabular.Read(stream, excel, input.Encoding ?? "utf8", input.Sheet);
            }
            log.Total = table.Rows.Count;
            if (input.Mapping?.Length > 12000) throw new InvalidDataException();
            var map = input.Mapping == null || api ? Normalizer.Suggest(table.Headers)
                : JsonSerializer.Deserialize<Dictionary<string, string>>(input.Mapping)!;
            if (map == null || map.Count > 8 || map.Keys.Any(k => k is not ("date" or "id" or "code" or "quantity" or "price" or "amount" or "notes" or "currency")))
                throw new InvalidDataException();
            var detailed = input.Type == "SALE" && new[] { "code", "quantity", "price" }.Any(k => !string.IsNullOrEmpty(map.GetValueOrDefault(k)));
            string[] required = detailed ? ["id", "date", "code", "quantity", "price"] : ["id", "date", "amount"];
            if (api && input.Type == "SALE" && !detailed) issues.Add(new(0, "columns"));
            if (log.Total == 0) issues.Add(new(0, "empty"));
            if (required.Any(k => !table.Headers.Contains(map.GetValueOrDefault(k))) ||
                map.Values.Where(v => !string.IsNullOrEmpty(v)).GroupBy(v => v).Any(g => g.Count() > 1)) issues.Add(new(0, "columns"));
            var products = await (from m in db.Mappings
                                  join p in db.Products on m.ProductId equals p.Id
                                  where m.SourceId == source.Id && p.UnitId == unitId && p.Active
                                  select new { m.Code, p.Id }).ToDictionaryAsync(x => x.Code, x => x.Id, ct);
            List<Sale> sales = [];
            List<FinancialRecord> records = [];
            HashSet<string> ids = [];
            HashSet<DateOnly> days = [];
            Dictionary<string, int> positions = [];
            if (issues.Count == 0)
                for (int i = 0; i < table.Rows.Count; i++)
                {
                    string Field(string key)
                    {
                        int idx = Array.IndexOf(table.Headers, map.GetValueOrDefault(key));
                        return idx < 0 ? "" : table.Rows[i][idx];
                    }
                    try
                    {
                        var id = Field("id");
                        if (string.IsNullOrWhiteSpace(id) || id.Length > 150) throw new FormatException();
                        if (!ids.Add(id)) { issues.Add(new(i + 2, "duplicate", id)); continue; }
                        positions[id] = i + 2;
                        var currency = string.IsNullOrEmpty(map.GetValueOrDefault("currency")) ? input.Currency : Field("currency").Trim().ToUpperInvariant();
                        if (!Business.Valid(currency)) { issues.Add(new(i + 2, "badCurrency", id)); continue; }
                        var day = Normalizer.Day(Field("date"));
                        if (api && (day < input.From || day > input.To)) throw new FormatException();
                        days.Add(day);
                        if (detailed)
                        {
                            if (!products.TryGetValue(Field("code"), out var product)) { issues.Add(new(i + 2, "unknown", Field("code"))); continue; }
                            var qty = Normalizer.Money(Field("quantity"));
                            var price = Normalizer.Money(Field("price"));
                            if (qty < 1 || qty != decimal.Truncate(qty) || qty > int.MaxValue || qty * price > 999999999999.99m ||
                                (Field("amount") != "" && Normalizer.Money(Field("amount")) != qty * price)) throw new FormatException();
                            sales.Add(new Sale
                            {
                                BranchId = source.BranchId,
                                SourceId = source.Id,
                                ProductId = product,
                                ExternalId = id,
                                Currency = currency!,
                                Date = Normalizer.Midnight(day),
                                Quantity = (int)qty,
                                Price = price,
                                Amount = qty * price
                            });
                        }
                        else records.Add(new FinancialRecord
                        {
                            BranchId = source.BranchId,
                            DataSourceId = source.Id,
                            CreatedBy = userId,
                            ExternalId = id,
                            Currency = currency!,
                            RecordDate = day,
                            RecordType = input.Type,
                            Amount = Normalizer.Money(Field("amount")),
                            Notes = Field("notes")
                        });
                    }
                    catch (FormatException) { issues.Add(new(i + 2, "invalid", Field("id"))); }
                }
            var digest = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { source.Id, source.Updated, sales, records = records.Select(r => new { r.RecordType, r.ExternalId, r.RecordDate, r.Currency, r.Amount, r.Notes, r.CreatedBy }) })));
            if (commit && digest != input.Confirm) issues.Add(new(0, "changed"));
            // Aynı şubedeki eşzamanlı aktarımlar kilit alındıktan sonra tekrar kontrol edilir.
            await using (var tx = await db.Database.BeginTransactionAsync(ct))
            {
                if (commit)
                {
                    await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock({source.BranchId})", ct);
                    // Ön izlemeden sonra kapatılan kaynakla veri yazılamaz.
                    if (!await db.Sources.AnyAsync(s => s.Id == source.Id && s.Active && s.Updated == source.Updated &&
                        db.Branches.Any(b => b.BranchId == s.BranchId && b.IsActive && db.BusinessUnits.Any(u => u.BusinessUnitId == b.BusinessUnitId && u.IsActive && db.Companies.Any(c => c.CompanyId == u.CompanyId && c.IsActive))), ct)) issues.Add(new(0, "changed"));
                }
                // Eski ve yeni simülatör kimlikleri aynı kaynakta aynı satırı temsil eder.
                // Geçmişe dokunma; gerçek sağlayıcı ve dosya kimliklerini eşleme.
                var lookup = ids.ToDictionary(id => id);
                if (api && input.Type == "SALE" && UsesMock(source, input.Type))
                {
                    for (int i = 0; i < 2; i++)
                    {
                        var current = $"{source.BranchId}-SALE-{i}";
                        var legacy = $"E-{101 + i}";
                        if (ids.Contains(current) && ids.Contains(legacy))
                            issues.Add(new(positions[current], "duplicate", current));
                        else if (ids.Contains(current)) lookup[legacy] = current;
                        else if (ids.Contains(legacy)) lookup[current] = legacy;
                    }
                }
                var keys = lookup.Keys.ToArray();
                var duplicates = await db.Sales.Where(s => s.SourceId == source.Id && keys.Contains(s.ExternalId!)).Select(s => s.ExternalId)
                    .Union(db.FinancialRecords.Where(r => r.DataSourceId == source.Id && keys.Contains(r.ExternalId!)).Select(r => r.ExternalId)).ToArrayAsync(ct);
                foreach (var id in duplicates.Select(key => lookup[key!]).Distinct())
                    issues.Add(new(positions[id], "duplicate", id));
                if (commit && detailed)
                {
                    var idsUsed = sales.Select(x => x.ProductId).Distinct().ToArray();
                    if (await db.Products.CountAsync(p => idsUsed.Contains(p.Id) && p.Active && p.UnitId == unitId, ct) != idsUsed.Length) issues.Add(new(0, "changed"));
                }
                if (input.Type == "SALE" && days.Count > 0)
                {
                    // Gün ve para birimi birlikte kontrol edilir. Farklı dövizler birbirinin satışını gizlemez.
                    var dates = days.ToArray();
                    var existing = await db.FinancialRecords.Where(r => r.BranchId == source.BranchId && r.VoidAt == null && r.RecordType == "SALE"
                        && dates.Contains(r.RecordDate) && (detailed || r.DataSourceId != source.Id)).Select(r => new { day = r.RecordDate, r.Currency })
                        .Union(db.Sales.Where(s => s.BranchId == source.BranchId && dates.Contains(DateOnly.FromDateTime(s.Date.AddHours(3)))
                        && (!detailed || s.SourceId != source.Id)).Select(s => new { day = DateOnly.FromDateTime(s.Date.AddHours(3)), s.Currency })).ToListAsync(ct);
                    var pairs = existing.ToHashSet();
                    if (records.Any(r => pairs.Contains(new { day = r.RecordDate, r.Currency })) || sales.Any(s => pairs.Contains(new { day = DateOnly.FromDateTime(s.Date.AddHours(3)), s.Currency }))) issues.Add(new(0, "overlap"));
                }
                if (commit && issues.Count == 0)
                {
                    log.Status = "SUCCESS"; log.Successful = log.Total; log.Completed = DateTime.UtcNow;
                    db.Logs.Add(log);
                    await db.SaveChangesAsync(ct);
                    foreach (var record in records) record.LogId = log.Id;
                    foreach (var sale in sales) sale.ImportId = log.Id;
                    db.AddRange(records); db.AddRange(sales);
                    await db.SaveChangesAsync(ct);
                    await tx.CommitAsync(ct);
                    return new { imported = log.Total };
                }
            }
            if (issues.Count > 0) await Failed(issues[0].Code);
            return new { table.Headers, table.Sheets, rows = table.Rows.Take(5), map, issues, digest, total = log.Total };
        }
        catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            var code = Failure(e, api);
            if (e is DbUpdateException) log.Successful = 0;
            await Failed(code);
            if (e is Npgsql.NpgsqlException || (e is InvalidOperationException && !excel && !api)) throw;
            return new { issues = new[] { new Issue(0, code) } };
        }
    }
}
