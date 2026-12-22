using CentralBusinessManagement.Services;
using Microsoft.Extensions.Configuration;
using System.Net;

namespace Tests;

public class TransportTests
{
    private static readonly ProviderMode Local = new(true, new("Host=127.0.0.1;Database=cbm_local_suite"));
    private sealed class Fake : HttpMessageHandler, IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(this, false) { Timeout = TimeSpan.FromMilliseconds(100) };
        public int Calls;
        public bool Slow;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Calls++;
            Assert.Equal("127.0.0.1", request.RequestUri!.Host);
            if (Slow) await Task.Delay(TimeSpan.FromSeconds(2), ct);
            return new HttpResponseMessage(HttpStatusCode.ServiceUnavailable);
        }
    }

    private sealed class Provider : HttpMessageHandler, IHttpClientFactory
    {
        public HttpClient CreateClient(string name)
        {
            Assert.Equal("external", name);
            return new(this, false);
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Assert.Equal("https", request.RequestUri!.Scheme);
            Assert.Equal("?from=2026-04-01&to=2026-04-30", request.RequestUri.Query);
            if (request.RequestUri.AbsolutePath == "/original")
                Assert.Equal("test-only", request.Headers.Authorization?.Parameter);
            else
            {
                Assert.Equal("/edited", request.RequestUri.AbsolutePath);
                Assert.Null(request.Headers.Authorization);
            }
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("""[{"transactionId":"X1","date":"2026-04-06","amount":32.5,"currency":"TRY"}]""")
            });
        }
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ExistingSourceGetsHttpsWithoutForwardingServerCredentials(bool development)
    {
        using var provider = new Provider();
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Integration:Sources:8:EXPENSE:Endpoint"] = "https://provider.example/original",
            ["Integration:Sources:8:EXPENSE:Bearer"] = "test-only"
        }).Build();
        var service = new Integration(null!, provider, new(development, new("Host=example.pooler.supabase.com;Database=postgres")), config);
        var source = new CentralBusinessManagement.Models.Source { Kind = "API", Id = 7 };
        Assert.Empty(service.Capabilities(source));
        source.Config = """{"Types":["EXPENSE"],"Endpoints":{"EXPENSE":"https://provider.example/edited"}}""";
        Assert.Equal(new[] { "EXPENSE" }, service.Capabilities(source));
        var rows = await service.Fetch(new(2026, 4, 1), new(2026, 4, 30), default, source, "EXPENSE");
        Assert.Equal("X1", Assert.Single(rows.Rows)[0]);
        source.Id = 8;
        await service.Fetch(new(2026, 4, 1), new(2026, 4, 30), default, source, "EXPENSE");
        source.Config = "{}";
        await service.Fetch(new(2026, 4, 1), new(2026, 4, 30), default, source, "EXPENSE");
    }

    [Theory]
    [InlineData("http://provider.example/data")]
    [InlineData("https://localhost/private")]
    [InlineData("https://127.0.0.1/data")]
    [InlineData("https://user@provider.example/data")]
    [InlineData("https://provider.example/data?sensitive=value")]
    [InlineData("https://provider.example/data#fragment")]
    public void RejectUnsafeConnectionSettings(string endpoint) => Assert.False(Integration.ValidEndpoint(endpoint));

    [Fact]
    public async Task TimeoutCancels()
    {
        using var fake = new Fake { Slow = true };
        var service = new Integration(null!, fake, Local, new ConfigurationBuilder().Build());
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => service.Fetch(null, null, default));
        Assert.Equal(1, fake.Calls);
    }

    [Fact]
    public async Task RetryIsBounded()
    {
        using var fake = new Fake();
        var service = new Integration(null!, fake, Local, new ConfigurationBuilder().Build());
        await Assert.ThrowsAsync<HttpRequestException>(() => service.Fetch(null, null, default));
        Assert.Equal(2, fake.Calls);
    }

    [Fact]
    public async Task NoDefaultProductionTarget()
    {
        using var fake = new Fake();
        var service = new Integration(null!, fake, new(false, new("Host=127.0.0.1;Database=cbm_local_suite")), new ConfigurationBuilder().Build());
        await Assert.ThrowsAsync<HttpRequestException>(() => service.Fetch(null, null, default));
        Assert.Equal(0, fake.Calls);
    }

    [Theory]
    [InlineData("Host=example.pooler.supabase.com;Database=postgres")]
    [InlineData("Host=example.pooler.supabase.com;Database=cbm_local_suite")]
    [InlineData("Host=127.0.0.1;Database=postgres")]
    public async Task DevelopmentNeverUsesMockOutsideLocalTestDatabase(string connection)
    {
        using var fake = new Fake();
        var service = new Integration(null!, fake, new(true, new(connection)), new ConfigurationBuilder().Build());
        Assert.Empty(service.Capabilities(new() { Kind = "API" }));
        Assert.NotEmpty(service.Capabilities(new() { Kind = "FILE" }));
        await Assert.ThrowsAsync<HttpRequestException>(() => service.Fetch(null, null, default));
        Assert.Equal(0, fake.Calls);
    }
}
