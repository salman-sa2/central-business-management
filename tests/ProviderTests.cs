using CentralBusinessManagement.Services;
using System.Net;

namespace Tests;

public class ProviderTests
{
    [Theory]
    [InlineData("::1", false)]
    [InlineData("::ffff:127.0.0.1", false)]
    [InlineData("fc00::1", false)]
    [InlineData("169.254.169.254", false)]
    [InlineData("172.16.0.1", false)]
    [InlineData("192.168.1.2", false)]
    [InlineData("10.1.2.3", false)]
    [InlineData("100.64.0.1", false)]
    [InlineData("1.1.1.1", true)]
    [InlineData("2606:4700:4700::1111", true)]
    public void AddressPolicy(string address, bool expected) => Assert.Equal(expected, ProviderTransport.IsPublic(IPAddress.Parse(address)));

    [Fact]
    public void RejectMixedTotals()
    {
        var row = new Line(1, 1, 1, new DateOnly(2026, 4, 1), "SALE", 10, null, null, null, true, 1);
        Assert.Throws<InvalidOperationException>(() => Totals.Sum([row, row with { Currency = "EUR" }]));
    }
}
