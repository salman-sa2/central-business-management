namespace CentralBusinessManagement.Services;

public static class Business
{
    // NUMERIC(14,2) ile uyumlu, iki ondalık basamak kullanan para birimleri.
    public static readonly string[] Currencies = ["TRY", "SAR", "USD", "EUR", "GBP", "AED", "CAD", "AUD", "CHF", "QAR", "EGP", "CNY"];
    public static readonly string[] Kinds = ["SALE", "PURCHASE", "EXPENSE", "RETURN"];
    public static bool Valid(string? code) => code != null && Currencies.Contains(code);
    public static TimeZoneInfo DisplayZone { get; set; } = TimeZoneInfo.FindSystemTimeZoneById("Asia/Riyadh");
    public static DateTime Local(DateTime value) => TimeZoneInfo.ConvertTimeFromUtc(value, DisplayZone);
    public static DateTime Start(DateOnly day) => TimeZoneInfo.ConvertTimeToUtc(day.ToDateTime(TimeOnly.MinValue), DisplayZone);
}
