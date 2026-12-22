using CentralBusinessManagement.Services;
using System.Text;
using ClosedXML.Excel;

namespace Tests;

public class IntegrationTests
{
    [Theory]
    [InlineData("١٢٣٫٤٥", "123.45")]
    [InlineData("۳٬۴۵۶٫۷۸", "3456.78")]
    [InlineData("1.234,56", "1234.56")]
    [InlineData("1,234.56", "1234.56")]
    [InlineData("0", "0")]
    public void Amounts(string value, string expected) => Assert.Equal(expected, Normalizer.Money(value).ToString(System.Globalization.CultureInfo.InvariantCulture));

    [Theory]
    [InlineData("1,250")]
    [InlineData("1.250")]
    [InlineData("1e3")]
    [InlineData("-1")]
    [InlineData("12..1")]
    [InlineData("1000000000000")]
    public void RejectAmbiguous(string value) => Assert.Throws<FormatException>(() => Normalizer.Money(value));

    [Fact]
    public void Balance()
    {
        var day = new DateOnly(2026, 4, 5);
        Line Row(string kind, decimal amount) => new(1, 1, 1, day, kind, amount, null, null, null, true, 1);
        var totals = Totals.Sum([Row("SALE", 15.10m), Row("RETURN", .15m), Row("EXPENSE", 1m), Row("PURCHASE", 14m)]);
        Assert.Equal(14.95m, totals.NetSales);
        Assert.Equal(-.05m, totals.Balance);
        Assert.Equal(new DateTime(2026, 4, 4, 21, 0, 0, DateTimeKind.Utc), Normalizer.Midnight(day));
    }

    [Fact]
    public void Csv()
    {
        using var input = new MemoryStream(Encoding.UTF8.GetBytes("\uFEFFالتاريخ;Adet;كود المنتج;not\n2026-04-05;۲;ITEM-A01;\"كرسي; Çınar\""));
        var table = Tabular.Read(input, false, "utf8", null);
        var map = Normalizer.Suggest(table.Headers);
        Assert.Equal("Adet", map["quantity"]);
        Assert.Equal("كود المنتج", map["code"]);
        Assert.Equal("التاريخ", map["date"]);
        Assert.Equal("كرسي; Çınar", table.Rows[0][3]);
    }

    [Fact]
    public void Spreadsheet()
    {
        var bytes = Reporting.Export([["ملاحظات", "Tutar", "Tarih", "id"], ["İstanbul · شحن", "٢٥٫٥٠", "2026-04-07", "X-101"]], true, true);
        using var stream = new MemoryStream(bytes);
        var table = Tabular.Read(stream, true, "utf8", null);
        Assert.Equal("İstanbul · شحن", table.Rows.Single()[0]);
        if (Environment.GetEnvironmentVariable("CBM_SAMPLE") is string path) File.WriteAllBytes(path, bytes);
    }

    [Fact]
    public void RejectFormula()
    {
        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet("A");
        sheet.Cell(1, 1).Value = "amount";
        sheet.Cell(2, 1).FormulaA1 = "1+2";
        using var input = new MemoryStream();
        book.SaveAs(input); input.Position = 0;
        Assert.Throws<InvalidDataException>(() => Tabular.Read(input, true, "utf8", null));
    }

    [Theory]
    [InlineData("=1+1")]
    [InlineData(" @test")]
    [InlineData("\t-1")]
    [InlineData("+1")]
    public void Escape(string input) => Assert.StartsWith("'", Reporting.Safe(input));
}
