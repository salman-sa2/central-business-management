# CBM — Merkezi İşletme Yönetimi ve Veri Entegrasyonu

CBM, farklı sistemler kullanan şubelerin satış, alış, gider ve iade kayıtlarını aynı yapıda toplamak için geliştirilmiş bir üniversite bitirme projesidir. Amaç, şirket ve iş birimi düzeyinde karşılaştırma yaparken her kaydın hangi şubeden ve kaynaktan geldiğini izleyebilmektir. CBM bir kasa uygulaması, ERP ya da tam muhasebe sistemi değildir. Nova Group yalnızca örnek kuruluştur.

![Örnek verilerle şirket gösterge paneli](frontend/public/screens/tr-dashboard.png)

## Neler yapılabilir?

- Şirket → iş birimi → şube ağacında kapsam seçilebilir. Ana menü her zaman kullanıcının genel görünümüne döner.
- Manuel kayıt, CSV, Excel ve yapılandırılmış REST API üzerinden gelen veriler birlikte raporlanır. Ürün kodları kaynak bazında eşlenir. Hatalı bir aktarımın hiçbir finansal satırı kaydedilmez.
- İşlem tarihi, kaynak, tür, kullanıcı ve para birimiyle filtreleme; ürün satışları, CSV/XLSX çıktısı ve A4 yazdırma desteklenir.
- Davet, kullanıcı atama, hesap durumları ve denetim günlüğü yetkiye göre kullanılabilir. Arayüz Türkçe, İngilizce ve Arapçadır.

## Mimari ve dizinler

Tarayıcı aynı kökteki `/api` yoluna istek gönderir. ASP.NET Core oturumu ve kapsamı doğrular, EF Core/Npgsql ile PostgreSQL'e erişir. REST sağlayıcısına yalnız sunucu bağlanır.

| Dizin | İçerik |
|---|---|
| [frontend](frontend) | React 19, TypeScript, Vite, React Router, i18next, Lucide ve tarayıcı testleri |
| [backend](backend) | .NET 10 Web API, kimlik doğrulama, EF Core, CsvHelper, ClosedXML ve raporlama |
| [database](database) | Sıralı PostgreSQL betikleri, örnek veriler ve CA sertifikası |
| [mock](mock) | Ayrı süreçte çalışan yerel REST sağlayıcısı |
| [tests](tests) | .NET birim ve bileşen testleri |
| [scripts](scripts) / [samples](samples) | Yerel kurulum ve aktarım örnekleri |
| [Project Description](Project%20Description) | Başlangıç gereksinimleri ve özgün şema |

## Mevcut uygulamayı inceleme

**Ana veritabanı mevcut Supabase projesidir.** [015 geçişi](DATABASE.md) 22 Aralık 2026 tarihinde tamamlandı. Mevcut 77 satırın önceki alanları ve 11 sıra değeri korundu. Geçişi tekrarlamayın.

1. [CBM arayüzünü](http://localhost:5174/) açıp mevcut hesabınızla oturum açın. Uygulama yerel bilgisayarda çalışır; kayıtlar Supabase'dedir.
2. Şirket, iş birimi veya şube seçin. Raporlarda TRY hareketlerini, kaynakları ve aktarım geçmişini rolünüz kapsamında inceleyin. Bu ortamda yapılan kayıtlar kalıcıdır.
3. [API tanımı](http://localhost:5201/openapi/v1.json) yerel geliştirme profilinde açıktır. Yeniden başlatmak için [kurulum kılavuzunu](INSTALLATION.md) izleyin.

Alttaki bağımsız örnek kurulum yalnız geliştirme ve yazma testleri içindir. Mevcut Supabase bağlantısı için gerekli değildir.

## Yerel başlangıç

Windows PowerShell, .NET 10 SDK, Node.js 24, npm, çalışan yerel PostgreSQL, `psql` ve `createdb` gerekir. Tarayıcı testleri Chrome kullanır. Komutları depo kökünden, ayrı PowerShell pencerelerinde çalıştırın.

**1. Veritabanı ve sunucu.** Aşağıdaki komutlar her çalıştırmada yeni ve bağımsız bir yerel veritabanı oluşturur. Örnek hesaplar için gerçek parolanızı kullanmayın.

~~~powershell
dotnet build
npm.cmd --prefix frontend ci
$env:PGPASSWORD = [System.Net.NetworkCredential]::new('',(Read-Host 'Yerel PostgreSQL' -AsSecureString)).Password
$env:CBM_TEST_PASSWORD = [System.Net.NetworkCredential]::new('',(Read-Host 'Gecici demo parolasi (12-256)' -AsSecureString)).Password
. ./scripts/Prepare-Local.ps1 -Port 5432 -User postgres
dotnet run --project backend --no-build --no-launch-profile
~~~

**2. Yerel sağlayıcı** (REST denemeleri için):

~~~powershell
dotnet run --project mock --no-build
~~~

**3. Arayüz:**

~~~powershell
$env:CBM_BACKEND='http://127.0.0.1:5218'
npm.cmd --prefix frontend run dev -- --port 5187
~~~

[Uygulamayı açın](http://localhost:5187). [Demo akışı ve örnek hesaplar](DEMO_GUIDE.md) · [Kurulum ve yapılandırma](INSTALLATION.md).

**Mevcut veritabanı:** Yerel hazırlama betiğini Supabase için kullanmayın. Uzak bağlantıda `VerifyFull` zorunludur. Bu sürüm [015](database/migrations/015_reporting_and_audit.sql) şemasını gerektirir.

## Roller

`ADMIN` tüm kuruluşları, `COMPANY_MANAGER` kendi şirketini, `BRANCH_MANAGER` kendi şubesini ve o şubenin muhasebecilerini yönetir. `ACCOUNTANT` yalnız atanmış şubesinde raporları görür, manuel kayıt girer, kendi manuel kaydını gerekçeyle iptal eder ve etkin kaynaklarla CSV / Excel aktarımı, REST API eşitlemesi ve geçmiş takibi yapar. Kaynakları, ürün eşlemelerini veya kullanıcıları yönetemez. [Ayrıntılı yetki tablosu](ROLES.md).

## Test ve sınırlar

~~~powershell
dotnet test --no-build
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run lint
~~~

[API ve Chrome testleri](TEST_REPORT.md) yalnızca ayrı yerel veritabanında çalıştırılmalıdır. İşlem verileri para birimine göre ayrılır, kur çevrimi yapılmaz. Kayıtlı net bakiye muhasebe kârı değildir. Üretim sağlayıcısı ve zamanlanmış eşitleme doğrulanmış özellikler değildir. Gelecekte daha büyük veri kümeleri için arka plan işleri ve kullanıcı onaylı, yapay zekâ destekli eşleme önerileri değerlendirilebilir.

[Kullanıcı kılavuzu](USER_GUIDE.md) · [Teknik dokümantasyon](TECHNICAL.md) · [Güvenlik](SECURITY_REPORT.md) · [Proje durumu](PROJECT_STATUS.md)
