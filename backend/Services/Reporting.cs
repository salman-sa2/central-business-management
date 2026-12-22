using ClosedXML.Excel;
using System.Text;


namespace CentralBusinessManagement.Services;

public record Line(long Id, long BranchId, long SourceId, DateOnly Day, string Kind, decimal Amount, string? Notes, string? Product, int? Quantity, bool Manual, long? Creator, string Currency = "TRY", DateTime Created = default, DateTime Updated = default, string? Actor = null, string? ExternalId = null);
public record Totals(decimal Sale, decimal Purchase, decimal Expense, decimal Return)
{
    // Bu değer muhasebe kârı değil, kaydedilen hareketlerin net bakiyesidir.
    public decimal NetSales => Sale - Return;
    public decimal Balance => NetSales - Purchase - Expense;
    public static Totals Sum(IEnumerable<Line> rows)
    {
        if (rows.Select(r => r.Currency).Distinct().Skip(1).Any()) throw new InvalidOperationException("Farklı para birimleri toplanamaz.");
        return ByKind(rows.Select(r => (r.Kind, r.Amount)));
    }
    internal static Totals ByKind(IEnumerable<(string Kind, decimal Amount)> rows)
    {
        decimal For(string kind) => rows.Where(r => r.Kind == kind).Sum(r => r.Amount);
        return new(For("SALE"), For("PURCHASE"), For("EXPENSE"), For("RETURN"));
    }
}

public static class Reporting
{
    // Eski kayıtlarda aynı şube ve gün için iki gösterim varsa ayrıntı önceliklidir.
    // Kaynak filtresi bu seçimden sonra uygulanır.
    public const string Ledger = """
        SELECT r."financial_recordID" AS "Id",r."branchID" AS "BranchId",r."data_sourceID" AS "SourceId",
            record_date AS "Day", record_type AS "Kind",amount AS "Amount", notes AS "Notes",
            NULL::text AS "Product",NULL::integer AS "Quantity",s.source_type='MANUAL' AS "Manual",r.created_by AS "Creator",
            r.currency::text AS "Currency",r.created_at AS "Created",r.updated_at AS "Updated",a.name AS "Actor",r.external_id AS "ExternalId"
        FROM public.financial_records r JOIN public.data_sources s USING ("data_sourceID","branchID")
        LEFT JOIN public.users a ON a."userID"=r.created_by
        WHERE void_at IS NULL AND (record_type!='SALE' OR NOT EXISTS (
            SELECT 1 FROM public.sales_transactions d WHERE d."branchID"=r."branchID"
            AND d.currency=r.currency AND (d.transaction_date AT TIME ZONE 'Asia/Riyadh')::date=r.record_date))
        UNION ALL
        SELECT t."sales_transactionID",t."branchID",t."data_sourceID",(transaction_date AT TIME ZONE 'Asia/Riyadh')::date,
            'SALE',total_amount,NULL,p.product_code || ' · ' || p.name,quantity,false,l.created_by,t.currency::text,t.created_at,t.created_at,a.name,t."external_transactionID"
        FROM public.sales_transactions t JOIN public.branches b USING ("branchID")
        JOIN public.products p ON p."productID"=t."productID" AND p."business_unitID"=b."business_unitID"
        JOIN public.data_sources s ON s."data_sourceID"=t."data_sourceID" AND s."branchID"=t."branchID"
        LEFT JOIN public.import_logs l ON l."import_logID"=t.import_id AND l."branchID"=t."branchID" AND l."data_sourceID"=t."data_sourceID"
        LEFT JOIN public.users a ON a."userID"=l.created_by
        """;

    public static string Safe(string? value)
    {
        if (string.IsNullOrEmpty(value)) return "";
        var first = value.TrimStart().FirstOrDefault();
        return "=+-@＝＋－＠".Contains(first) || value[0] is '\t' or '\n' or '\r' ? "'" + value : value;
    }

    // CSV metni formül olarak yorumlanmamalı. XLSX'te metin ve sayılar ayrı hücre türleridir.
    public static byte[] Export(IEnumerable<object?[]> rows, bool excel, bool rtl, string? currency = null, string? context = null)
    {
        if (!excel)
        {
            string Quote(object? value)
            {
                var s = value switch
                {
                    DateOnly d => d.ToString("yyyy-MM-dd"),
                    DateTime dt => dt.ToString("yyyy-MM-dd HH:mm:ss"),
                    string str => Safe(str),
                    _ => Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture) ?? ""
                };
                return "\"" + s.Replace("\"", "\"\"") + "\"";
            }
            return Encoding.UTF8.GetBytes("\uFEFF" + string.Join("\r\n", rows.Select(row => string.Join(",", row.Select(Quote)))));
        }
        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet("CBM");
        sheet.RightToLeft = rtl;
        var index = 0;
        int width = 0, last = 0;
        foreach (var row in rows)
        {
            index++;
            if (index == 1) width = row.Length;
            if (row.Length == 0) last = index - 1;
            for (int i = 0; i < row.Length; i++)
            {
                var cell = sheet.Cell(index, i + 1);
                switch (row[i])
                {
                    case DateOnly day: cell.Value = day.ToDateTime(TimeOnly.MinValue); cell.Style.DateFormat.Format = "yyyy-mm-dd"; break;
                    case DateTime stamp: cell.Value = stamp; cell.Style.DateFormat.Format = "yyyy-mm-dd hh:mm:ss"; break;
                    case decimal amount: cell.Value = amount; cell.Style.NumberFormat.Format = "#,##0.00 \" " + currency + "\""; break;
                    case int quantity: cell.Value = quantity; break;
                    case string str: cell.Value = str; break;
                }
            }
        }
        if (width > 0)
        {
            var header = sheet.Range(1, 1, 1, width);
            header.Style.Font.Bold = true;
            header.Style.Fill.BackgroundColor = XLColor.FromHtml("#284539");
            header.Style.Font.FontColor = XLColor.White;
            sheet.Row(1).Height = 23;
            sheet.Columns(1, width).Width = 26;
            sheet.SheetView.FreezeRows(1);
            if (context != null)
            {
                sheet.Range(1, 1, last == 0 ? index : last, width).SetAutoFilter();
                sheet.Range(2, 1, Math.Max(2, index), width).Style.Alignment.WrapText = true;
                sheet.Range(index + 2, 1, index + 2, width).Merge().FirstCell().Value = context;
                sheet.Row(index + 2).Height = 38;
                sheet.Cell(index + 2, 1).Style.Alignment.WrapText = true;
            }
        }
        using var memory = new MemoryStream();
        book.SaveAs(memory);
        return memory.ToArray();
    }
}
