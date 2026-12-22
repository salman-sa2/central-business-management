using System.Net;
using System.Net.Sockets;

namespace CentralBusinessManagement.Services;

// Sunucu ayarındaki alan adını bağlantı anında çözeriz. Kontrol edilen IP'ye doğrudan
// bağlanarak ikinci bir DNS çözümlemesini önleriz. HTTPS ad/sertifika kontrolü HttpClient'ta kalır.
public static class ProviderTransport
{
    public static SocketsHttpHandler Create(bool development)
    {
        var handler = new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false, UseProxy = false };
        if (!development) handler.ConnectCallback = Connect;
        return handler;
    }
    public static bool IsPublic(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        var b = address.GetAddressBytes();
        if (b.Length == 16) return (b[0] & 0xe0) == 0x20 && !(b[0] == 0x20 && (b[1] == 2 || b[1] == 1 && (b[2] == 0 || b[2] == 13 && b[3] == 184)));
        return b[0] switch
        {
            0 or 10 or 127 or >= 224 => false,
            100 when b[1] is >= 64 and <= 127 => false,
            169 when b[1] == 254 => false,
            172 when b[1] is >= 16 and <= 31 => false,
            192 when b[1] == 168 || b[1] == 0 && b[2] is 0 or 2 => false,
            198 when b[1] is 18 or 19 || b[1] == 51 && b[2] == 100 => false,
            203 when b[1] == 0 && b[2] == 113 => false,
            _ => true
        };
    }
    private static async ValueTask<Stream> Connect(SocketsHttpConnectionContext context, CancellationToken ct)
    {
        var target = context.DnsEndPoint;
        var addresses = await Dns.GetHostAddressesAsync(target.Host, ct);
        if (addresses.Length == 0 || !addresses.All(IsPublic)) throw new HttpRequestException();
        var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try
        {
            await socket.ConnectAsync(addresses, target.Port, ct);
            return new NetworkStream(socket, ownsSocket: true);
        }
        catch { socket.Dispose(); throw; }
    }
}
