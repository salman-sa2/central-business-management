using System.Text.Json;
using CentralBusinessManagement.Models;

namespace CentralBusinessManagement.Services;

// Başlangıçta EF ile aynı bağlantıdan türetilir; Development tek başına yeterli değildir.
public sealed class ProviderMode(bool development, Npgsql.NpgsqlConnectionStringBuilder connection)
{
    public bool LocalMock { get; } = development && connection.Host == "127.0.0.1"
        && connection.Database?.StartsWith("cbm_local_", StringComparison.Ordinal) == true;
}

public partial class Integration
{
    public static bool ValidEndpoint(string? endpoint) =>
        endpoint is { Length: > 0 and <= 2048 } && !endpoint.Any(c => char.IsWhiteSpace(c) || char.IsControl(c) || c == '\\')
        && Uri.TryCreate(endpoint, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
        && !uri.IsLoopback && uri.HostNameType == UriHostNameType.Dns && uri.UserInfo == ""
        && uri.Query == "" && uri.Fragment == "" && uri.IsWellFormedOriginalString();

    public string[] ServerTypes(long id) => Business.Kinds.Where(t => mode.LocalMock || ValidEndpoint(Endpoint(id, t))).ToArray();

    public string[] Capabilities(Source source)
    {
        if (source.Kind != "API") return Business.Kinds;
        var endpoints = source.Connection().Endpoints;
        var defaults = ServerTypes(source.Id);
        return Business.Kinds.Where(t => endpoints != null && endpoints.TryGetValue(t, out var url)
            ? ValidEndpoint(url) : defaults.Contains(t)).ToArray();
    }
    string? Endpoint(long id, string type) => config[$"Integration:Sources:{id}:{type}:Endpoint"] ??
        (type == "SALE" ? config["Integration:SalesEndpoint"] : null);

    bool UsesMock(Source? source, string type) => mode.LocalMock && source?.Connection().Endpoints?.ContainsKey(type) != true;

    public async Task<Table> Fetch(DateOnly? from, DateOnly? to, CancellationToken ct, Source? source = null, string type = "SALE")
    {
        var section = config.GetSection($"Integration:Sources:{source?.Id}:{type}");
        var mock = UsesMock(source, type);
        var configured = Endpoint(source?.Id ?? 0, type);
        var endpoint = mock ? "http://127.0.0.1:5299/" + (type == "SALE" ? "sales" : "movements")
            : source?.Connection().Endpoints?.GetValueOrDefault(type) ?? configured;
        if (!mock && !ValidEndpoint(endpoint)) throw new HttpRequestException();
        using var client = clients.CreateClient(mock ? "mock" : "external");
        client.MaxResponseContentBufferSize = 1_000_000;
        // Sunucudaki anahtar yalnızca tanımlandığı tam adrese gönderilir.
        if (!mock && endpoint == configured && section["Bearer"] is string token)
            client.DefaultRequestHeaders.Authorization = new("Bearer", token);
        var url = FormattableString.Invariant($"{endpoint}?from={from ?? new DateOnly(1900, 1, 1):yyyy-MM-dd}&to={to ?? Normalizer.Today:yyyy-MM-dd}");
        if (mock) url += $"&branch={source?.BranchId ?? 1}&type={type}";
        for (int attempt = 0; ; attempt++)
        {
            try
            {
                var bytes = await client.GetByteArrayAsync(url, ct);
                using var doc = JsonDocument.Parse(bytes, new JsonDocumentOptions { MaxDepth = 8 });
                if (doc.RootElement.ValueKind != JsonValueKind.Array || doc.RootElement.GetArrayLength() > 2000) throw new InvalidDataException();
                var fields = type == "SALE" ? new[] { "transactionId", "sku", "soldAt", "qty", "price", "currency" } :
                    new[] { "transactionId", "date", "amount", "notes", "currency" };
                var rows = new List<string[]>();
                foreach (var row in doc.RootElement.EnumerateArray())
                {
                    if (row.ValueKind != JsonValueKind.Object) throw new InvalidDataException();
                    var cells = fields.Select(field =>
                    {
                        string key = mock ? field : section["Fields:" + field] ?? field;
                        if (!row.TryGetProperty(key, out var value))
                        {
                            if (field == "notes") return "";
                            if (field == "currency") return section["Currency"] ?? (config["Integration:SalesEndpoint"] == endpoint && type == "SALE" ? "TRY" : "");
                            throw new InvalidDataException();
                        }
                        if (value.ValueKind is not (JsonValueKind.Number or JsonValueKind.String) || value.ToString().Length > 1000 ||
                            value.ToString().Contains('\0')) throw new InvalidDataException();
                        return value.ToString();
                    }).ToArray();
                    rows.Add(cells);
                }
                return new(fields, rows, []);
            }
            catch (HttpRequestException e) when (attempt == 0 && (e.StatusCode == null || (int)e.StatusCode >= 500))
            { await Task.Delay(250, ct); }
        }
    }
}
