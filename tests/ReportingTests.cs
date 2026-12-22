using CentralBusinessManagement.Services;
using ClosedXML.Excel;
using System.Text;

namespace Tests;

public class ReportingTests
{
    [Fact]
    public void KeepsTypesAndArabicSheet()
    {
        var day = new DateOnly(2026, 4, 5);
        var time = new DateTime(2026, 4, 5, 14, 12, 22);
        using var stream = new MemoryStream(Reporting.Export([["التاريخ","الكمية","المبلغ","وقت","كود"],
            [day,3,12.35m,time,"=SUM(A1:A2)"]], true, true, "SAR", "CBM"));
        using var book = new XLWorkbook(stream);
        var sheet = book.Worksheet(1);
        Assert.True(sheet.RightToLeft);
        Assert.True(sheet.AutoFilter.IsEnabled);
        Assert.Equal(XLDataType.DateTime, sheet.Cell("A2").DataType);
        Assert.Equal(XLDataType.Number, sheet.Cell("B2").DataType);
        Assert.Equal(XLDataType.Number, sheet.Cell("C2").DataType);
        Assert.Equal(12.35m, sheet.Cell("C2").GetValue<decimal>());
        Assert.Contains("SAR", sheet.Cell("C2").Style.NumberFormat.Format);
        Assert.Equal(time, sheet.Cell("D2").GetDateTime());
        Assert.False(sheet.Cell("E2").HasFormula);
        Assert.Equal("=SUM(A1:A2)", sheet.Cell("E2").GetString());
    }

    [Fact]
    public void CsvQuotesAndNumericSigns()
    {
        var csv = Encoding.UTF8.GetString(Reporting.Export([["Çınar,\"أ\"\nB", "=A1", -3.5m]], false, false));
        Assert.Equal("\uFEFF\"Çınar,\"\"أ\"\"\nB\",\"'=A1\",\"-3.5\"", csv);
    }

    [Fact]
    public void RiyadhBoundary()
    {
        var start = Business.Start(new DateOnly(2026, 4, 1));
        Assert.Equal(new DateTime(2026, 3, 31, 21, 0, 0, DateTimeKind.Utc), start);
        Assert.Equal(new DateTime(2026, 4, 1, 0, 0, 0), Business.Local(start));
    }

    [Theory]
    [InlineData("TRY", true)]
    [InlineData("SAR", true)]
    [InlineData("EUR", true)]
    [InlineData("usd", false)]
    [InlineData("ZZZ", false)]
    public void SupportedCurrency(string code, bool expected) => Assert.Equal(expected, Business.Valid(code));

    [Fact]
    public void TurkishAndArabicCurrencyColumns()
    {
        Assert.Equal("Para Birimi", Normalizer.Suggest(["Para Birimi"])["currency"]);
        Assert.Equal("رمز العملة", Normalizer.Suggest(["رمز العملة"])["currency"]);
    }
}
