using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace CentralBusinessManagement.Services;

public static class Normalizer
{
    // Yalnız sayısal alanlar dönüştürülür; ürün kodları ve açıklamalar aynen kalır.
    public static decimal Money(string input)
    {
        var value = string.Concat(input.Trim().Select(c => c switch
        {
            >= '٠' and <= '٩' => (char)('0' + c - '٠'),
            >= '۰' and <= '۹' => (char)('0' + c - '۰'),
            _ => c
        }));
        if (Regex.IsMatch(value, @"^[0-9]{1,3}(٬[0-9]{3})+(٫[0-9]{1,2})?$")) value = value.Replace("٬", "");
        if (Regex.IsMatch(value, @"^[0-9]{1,3}(,[0-9]{3})+\.[0-9]{1,2}$")) value = value.Replace(",", "");
        if (Regex.IsMatch(value, @"^[0-9]{1,3}(\.[0-9]{3})+,[0-9]{1,2}$")) value = value.Replace(".", "");
        if (!Regex.IsMatch(value, @"^[0-9]{1,12}([.,٫][0-9]{1,2})?$")) throw new FormatException();
        return decimal.Parse(value.Replace('٫', '.').Replace(',', '.'), CultureInfo.InvariantCulture);
    }

    public static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(3));
    public static DateOnly Day(string value)
    {
        var day = DateOnly.ParseExact(value.Trim(), ["yyyy-MM-dd", "dd.MM.yyyy"], CultureInfo.InvariantCulture);
        if (day.Year < 1900 || day > Today) throw new FormatException();
        return day;
    }
    public static DateTime Midnight(DateOnly day) => new DateTimeOffset(day, TimeOnly.MinValue, TimeSpan.FromHours(3)).UtcDateTime;

    private static readonly Dictionary<string, string[]> Aliases = new()
    {
        ["currency"] = ["currency", "currencycode", "parabirimi", "döviz", "العملة", "رمز العملة"],
        ["id"] = ["id", "externaltransactionid", "transactionid", "işlemno", "islemno", "رقم العملية", "المعرف"],
        ["date"] = ["date", "recorddate", "transactiondate", "tarih", "soldat", "التاريخ"],
        ["code"] = ["sku", "productcode", "itemcode", "urunkodu", "ürünkodu", "كود المنتج"],
        ["quantity"] = ["quantity", "qty", "adet", "الكمية"],
        ["price"] = ["unitprice", "price", "birimfiyat", "سعر الوحدة"],
        ["amount"] = ["amount", "totalamount", "total", "tutar", "المبلغ"],
        ["notes"] = ["notes", "not", "açıklama", "ملاحظات", "الملاحظات"]
    };
    public static Dictionary<string, string> Suggest(string[] headers)
    {
        static string Key(string s) => s.Normalize(NormalizationForm.FormC).Trim().Replace("_", "").Replace(" ", "").Replace('İ', 'I').ToLowerInvariant();
        return Aliases.ToDictionary(a => a.Key, a => headers.FirstOrDefault(h => a.Value.Any(v => Key(h) == Key(v))) ?? "");
    }
}
