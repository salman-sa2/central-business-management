# Kurulum ve yapılandırma kılavuzu

## Supabase bağlantılı uygulamayı yeniden başlatma

Ana projede 015 uygulandı. Yerel PostgreSQL, mock, başlangıç verisi veya yeniden geçiş gerekmez. Geliştirme profilinde sunucu bağlantısı .NET User Secrets içindeki `ConnectionStrings:Postgres` ayarından okunur. Önceki test oturumundan kalan `ConnectionStrings__Postgres` veya `CBM_BACKEND` değişkenlerinin bu ayarı geçersiz kılmadığı temiz terminaller kullanın.

Bağımlılıklar kurulu ve çözüm derlenmişse depo kökünde iki ayrı terminalde çalıştırın:

~~~powershell
# Terminal 1 — API
dotnet run --project backend --no-build --launch-profile http
~~~

~~~powershell
# Terminal 2 — arayüz
npm.cmd --prefix frontend run dev
~~~

[Arayüz](http://localhost:5174/) istekleri [API'ye](http://localhost:5201/openapi/v1.json) aynı kökten iletir. VS Code görevleri: **CBM: API (Supabase)** ve **CBM: Frontend**. Bu adresler yerel inceleme içindir; genel internet dağıtımı değildir. [Yedekleme ve kurtarma](DATABASE.md) için PostgreSQL 17 istemci araçları yeterlidir.

## Yerel geliştirme

1. `dotnet --version`, `node --version`, `npm.cmd --version`, `psql --version` ve `createdb --version` ile araçları doğrulayın. Yerel PostgreSQL hizmeti açık olmalıdır. Test ortamında .NET 10, Node.js 24 ve PostgreSQL 18 araçları kullanıldı.
2. [Başlangıç komutlarını](README.md#yerel-başlangıç) depo kökünde çalıştırın. Varsayılan PostgreSQL bağlantısı `127.0.0.1:5432` ve kullanıcı `postgres` içindir. Kurulumunuz farklıysa `-Port` ve `-User` değerlerini değiştirin. Yerel kullanıcı yeni veritabanı oluşturabilmelidir.
3. [Hazırlık betiği](scripts/Prepare-Local.ps1) başındaki nokta ve boşluk önemlidir: bağlantı ile örnek hesap ayarları aynı PowerShell sürecinde kalır. Betik `cbm_local_` ön ekli benzersiz bir veritabanı oluşturur, SQL betiklerini ve örnek verileri yükler. Çıktıdaki veritabanı adını saklayın. Bir hata oluşursa sunucuya geçmeden önce betiğin hatasını inceleyin.
4. Sunucu `127.0.0.1:5218`, sağlayıcı `127.0.0.1:5299` ve Vite `localhost:5187` üzerinde çalışır. Geliştirme oturumunu tarayıcıda aynı adresle sürdürün. Vite, `/api` çağrılarını `CBM_BACKEND` adresine yönlendirir. Varsayılan geliştirme profili farklıdır: Vite 5174, HTTP API 5201.
5. `Ctrl+C` ile süreçleri durdurun. Aynı PowerShell penceresinde yalnızca sunucu komutunu tekrarlamak mevcut veritabanını kullanır. Betiği yeniden çalıştırmak aynı veritabanını temizlemez, yeni bir tane oluşturur. İş sonunda sırların bulunduğu pencereleri kapatın.

## Ayarlar

| Değişken | Anlamı |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | Yerel betik `Development` kullanır. Üretimde örnek kullanıcı komutlarını çalıştırmayın. Yerel test işareti üretimde kapalıdır. |
| `ConnectionStrings__Postgres` | Yalnız sunucuda. ASP.NET Core User Secrets veya dağıtımın sır deposu kullanılabilir. |
| `Business__DisplayZone` | Zaman damgaları için IANA bölgesi; varsayılan `Asia/Riyadh`. Tarayıcı ve işletim sisteminin tanıdığı bir ad seçin. |
| `CBM_BACKEND` | Yalnız Vite geliştirme vekilinin hedefi. Tarayıcıya bir veritabanı bağlantısı verilmez. |
| `CBM_TEST_PASSWORD` | Yerel örnek hesaplar ve uçtan uca testler için geçici parola. Üretim ayarı değildir. |

Üretimde bağlantı biçimi: `Host=<sunucu>;Port=<port>;Database=<veritabani>;Username=<rol>;Password=<sir>;SSL Mode=VerifyFull`. Sunucu [CA sertifikasını](database/prod-ca-2021.crt) uygulama köküne göre çözer. Dosya yoksa dağıtımdaki doğru `Root Certificate` ayarını kullanın. Sertifika veya sunucu adı hatasını doğrulamayı kapatarak çözmeyin.

## REST sağlayıcısı

Yerel mock izni ve `/api/local-test` yalnız şu koşullarda açılır: ortam `Development`, PostgreSQL sunucusu tam olarak `127.0.0.1`, veritabanı adı `cbm_local_` ile başlayan bir test veritabanı olmalıdır. Supabase ile mock kullanılmaz. Geliştirme profilinde de gerçek HTTPS sağlayıcısı yapılandırılabilir. Supabase bağlantısına yerel tünel üzerinden test adı vermeyin.

`ADMIN` veya ilgili `COMPANY_MANAGER`, **Veri kaynağı → Düzenle** bölümünde tür başına HTTPS URL belirleyebilir. Adres boş bırakılırsa ilgili sunucu ayarı kullanılır. Etkin kaynakta her seçili tür için bir adres gerekir. Sunucu ayarını kaynak kimliğinden sonra tanımlayacaksanız önce kaynağı pasif kaydedin. Aşağıdaki `17` örnek kimliktir; kendi kaynağınızla değiştirin.

~~~text
Integration__Sources__17__SALE__Endpoint=https://provider.example/sales
Integration__Sources__17__SALE__Fields__transactionId=order_no
Integration__Sources__17__SALE__Fields__sku=item_code
Integration__Sources__17__SALE__Currency=TRY
~~~

`Bearer` gerekiyorsa aynı bölümün `__Bearer` değerini yalnız sır deposunda tanımlayın. Token yalnız sunucuda tanımlı tam URL ile eşleşen isteklerde gönderilir. Başka bir URL seçildiğinde eski token aktarılmaz. Diğer bölümler `PURCHASE`, `EXPENSE` ve `RETURN` olabilir. Her bölüm kendi tarih aralığını kabul eden, **ilgili şubeye özgü** uç noktayı kullanmalıdır. Şube ayrımını sağlayıcı tarafında da doğrulayın. Yanıtta para birimi yoksa doğrulanmış sabit `Currency` gereklidir. Eski `Integration__SalesEndpoint` ayarı yalnız satış uyumluluğu içindir; birden fazla şubeye aynı veriyi vermemesi için ayrı uçlar tercih edilmelidir. [Alan sözleşmesi](TECHNICAL.md).

## Dağıtım ve tanılama

- Uygulama başlangıçta şemayı güncellemez. [Veritabanı geçişini](DATABASE.md) uygulama sürümüyle birlikte planlayın. Deneme verilerini uzak ortama aktarmayın.
- `npm.cmd --prefix frontend run build` çıktısını HTTPS altında sunun; `/api` sunucuya, diğer uygulama yolları `index.html` dosyasına gitmelidir. Güvenilir vekil/TLS ayarlarını ortama göre doğrulayın. Oturum ve davetler için Data Protection anahtarlarını kalıcı ve korumalı tutun.
- `401`: hesap durumunu, oturumu ve atanmış şubeyi kontrol edin. `403`: kapsamı, işlem iznini ve yazma çağrılarındaki `X-CBM` başlığını kontrol edin. `429`: giriş sınırı veya eşzamanlı aktarım sınırı dolmuştur. `502`: sağlayıcı, yetkilendirme, zaman aşımı veya yanıt şemasını kontrol edin. Hata kayıtlarına bağlantı dizesini veya davet kodunu eklemeyin.
