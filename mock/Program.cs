// Her mağaza kendi dış işlem numaralarını ve tutarlarını üretir.
var app = WebApplication.CreateBuilder(args).Build();
app.MapGet("/products", () => new[] { new { sku = "SKU-101", productName = "شاشة İzmir" }, new { sku = "SKU-102", productName = "Klavye" } });
app.MapGet("/sales", (DateOnly? from, DateOnly? to, long? branch, string? scenario) => Feed("SALE", from, to, branch, scenario));
app.MapGet("/movements", (string type, DateOnly? from, DateOnly? to, long branch) => Feed(type, from, to, branch, null));
app.Run("http://127.0.0.1:5299");

static IResult Feed(string type, DateOnly? from, DateOnly? to, long? branch, string? scenario)
{
    if (type is not ("PURCHASE" or "RETURN" or "EXPENSE" or "SALE")) return Results.BadRequest();
    var key = branch ?? 1;
    var shift = (key - 1) % 97;
    var list = new List<object>();
    for (var i = 0; i < 2; i++)
    {
        var day = new DateOnly(2026, 4, 5 + i);
        if (day < from || day > to) continue;
        var transactionId = $"{key}-{type}-{(scenario == "duplicate" ? 0 : i)}";
        var soldAt = day.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
        if (type == "SALE") list.Add(new
        {
            transactionId,
            sku = scenario == "unknown" ? "NOT-MAPPED" : i == 0 ? "SKU-101" : "SKU-102",
            productName = i == 0 ? "شاشة İzmir" : "Klavye",
            soldAt,
            qty = 2 + i,
            price = (i == 0 ? 1450.25m : 320m) + shift,
            currency = "TRY"
        });
        else list.Add(new { transactionId, date = soldAt, amount = (type == "PURCHASE" ? 540m : type == "RETURN" ? 80m : 45m) + shift + i, currency = "TRY", notes = $"Mağaza {key}" });
    }
    return Results.Ok(list);
}
