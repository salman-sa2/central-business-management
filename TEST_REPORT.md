# Test dokümantasyonu

## Son doğrulama — 23 Aralık 2026

Beş düzeltme için .NET ve arayüz derlemeleri, Oxlint, 53 .NET testi, 16 API testi (eski kimlik provası dahil) ve 6 Chrome testi geçti. Son koşularda başarısız veya atlanan test yoktu. Yazma testleri yalnız geçici PostgreSQL kopyasında yapıldı.

- Yönetici mevcut kaynağı düzenleyip ayarları yeniden açtı. Mock kapalıyken boş adres reddedildi; HTTPS URL kaydından sonra aynı kaynağın sekiz satırı ve toplamları değişmedi. HTTP test sağlayıcısıyla Bearer değerinin farklı adrese gönderilmediği doğrulandı. Ticari sağlayıcıya bağlanılmadı. Yeniden başlatma sonrasında OpenAPI, ekran görüntüleri, yetkisiz istekler ve test işaretini kapsayan 24 HTTP kontrolü geçti.
- Muhasebeci kendi şubesinde CSV, XLSX ve mock REST API aktarımı yaptı; tekrarlar engellendi. Başka şube, kullanıcı dizini, denetim, kaynak ve eşleme yönetimi ile başka kullanıcının kaydını iptal etme istekleri reddedildi.
- Chrome ile profil alanları, ana bakiye, mobil RTL tutarları ve aynı/farklı gün gösterimi kontrol edildi. CSV ve XLSX oluşturma/güncelleme tarih ve saatleri ile API ve denetim zamanları ayrıca doğrulandı.

## Önceki doğrulama — 22 Aralık 2026

Yazma testleri yalnızca geçici PostgreSQL kopyalarında, ASP.NET Core geliştirme sunucusu, ayrı REST mock ve Chrome ile yürütüldü. Supabase üzerinde onaylanan 015 geçişi uygulandı. Ana projede örnek veri betikleri ve yazma testleri çalıştırılmadı.

| Kontrol | Sonuç | Kapsam |
|---|---|---|
| `dotnet build --no-restore` | Başarılı, 0 hata / 0 uyarı | API, test projesi ve mock |
| `dotnet test tests/tests.csproj --no-build --no-restore` | 45 geçti, 0 başarısız, 0 atlandı | Sayı, tarih, para, CSV/XLSX, formüller, ağ sınırları ve yerel olmayan bağlantıda mock engeli |
| `npm.cmd --prefix frontend run test:api` | 15 geçti, 0 başarısız, 0 atlandı | 14 standart senaryo ve 1 eski kimlik provası; HTTP, PostgreSQL ve mock |
| `npm.cmd --prefix frontend test` | 5 geçti, 0 başarısız | Chrome, dört rol, kapsam, form, mobil, dil ve yazdırma |
| `npm.cmd --prefix frontend run build` | Başarılı | TypeScript ve Vite üretim paketi |
| `npm.cmd --prefix frontend run lint` | Başarılı | Oxlint |
| [014 → 015 geri yükleme provası](database/checks/015_snapshot.sql) | Başarılı | PostgreSQL 17.11 kaynağından 17.12 kopyasına; 77 satırın eski sütunları ve 11 sıra değeri değişmedi. |
| [SQL güvenlik ve bütünlük testleri](tests/015_restore_checks.sql) | Başarılı | 22 beklenen ret, geçerli denetim yazma/okuma, nesne ve etkin izin kontrolleri |
| Bağımlılık kontrolü | İnceleme anında bildirim yok | npm denetimi ve `dotnet list package --vulnerable --include-transitive --no-restore`; güvenlik garantisi değildir |

### Ana veritabanı ve çalışan uygulama

- Geçişten önce ve sonra alınan iki ayrı arşiv boş PostgreSQL 17.12 ortamlarında açıldı. Geçiş sonrası arşivde de 22 olumsuz kontrol geçti. Supabase'de bağımsız oturumla yapılan son kontrolde geçmiş satır özeti değişmedi. [Rapor sorgusu](backend/Services/Reporting.cs) 12 geçerli hareket, 5.401,50 TRY satış ve 4.801,80 TRY kayıtlı net bakiye döndürdü.
- Çalışan uygulamada 15 HTTP kontrolü geçti: ana sayfa ve OpenAPI 200; doğrudan API ve Vite üzerinden yetkisiz profil, çalışma alanı, denetim ve rapor istekleri 401; yerel test işareti 404; özel başlığı olmayan giriş 403. Var olmayan bir test hesabının giriş isteği 401 döndürdü. Oturum açılmış rollerin yazma davranışları yalnız izole ortamda sınandı.
- Arayüzde Türkçe ve İngilizce soldan sağa, Arapça sağdan sola görüntülendi. Oturum açılmadan raporlara gidildiğinde giriş ekranı açıldı. Bu kontrolde sayfa hatası görülmedi.

### 015 kabul sonuçları

- Arşiv iki kez ayrı, boş hedeflere geri yüklendi. Yanlış SHA-256 ve dolu hedef reddedildi. [Geçiş kılavuzundaki](DATABASE.md) dosya ile geri yüklenen kopyada işlem yapıldı. Kaynak, geri yüklenen kopya ve geçiş sonrası eski sütunlar için SHA-256: `d77098117f6d7a0589f8124d7e85da295d3eea8f62a35b68391fbd7c8b55e716`.
- 8 finansal hareket (iptal dahil 1.062,05; hariç 1.049,70 TRY), 5 satış (12 adet, 4.951,50 TRY) ve 17 aktarım (5 başarılı, 12 başarısız) korundu. 12 tabloda RLS açık; 61 kısıt ve 32 indeks geçerli. Eski satışların aktarım bağı ve eski aktarımların türü boş.
- Şirket/şube, kaynak/şube ve aktarım uyuşmazlıkları, geçersiz para ve tür, denetim satırı değişiklikleri ve yetkisiz roller sınandı. Açık geri alma ve işlem sonuna eklenen kasıtlı hata sonrasında özgün 23 indeks, 48 kısıt ve sıra izinleri tekrar doğrulandı. İkinci kez uygulanmaya çalışılan 015 reddedildi.
- API ve Chrome için PostgreSQL 18.6 üzerinde önceki 014 test verisinin geçici kopyası kullanıldı. `CBM_LEGACY_MOCK=1` yalnız ilk API kaynağında eski iki kimliğin bulunduğu test kopyası içindir. Ön izleme ve onay her ikisini de reddetti; eski satışlar aynı ve aktörsüz kaldı. İkinci şubenin yeni satışları doğru aktöre bağlandı. İlk Chrome koşusunda giriş sınırına takılan son test, sınır değiştirilmeden ayrı dakikada tam paketle geçti.

### Neler sınandı?

- [API senaryoları](frontend/e2e/local.test.mjs): davet, tekrar kullanım, yetki yükseltme ve şirket/şube sınırları, hesap değişikliğiyle oturum iptali, kullanıcı dizini, denetim filtreleri, atanmış aktör, CSRF başlığı ve çıkış. Muhasebecinin dizin ve denetim istekleri reddedildi.
- Aynı dosyanın tekrar gönderimi, eşzamanlı iki onaydan yalnız birinin kaydedilmesi, değişen içerik, eşlenmemiş ürün, kod çakışması ve yeniden eşleme denendi. İki mock şubesinin dört türü ve birbirinden farklı dış kimlikleri karşılaştırıldı.
- Şirket varsayılanı TRY'den SAR'a geçirildiğinde eski TRY tutarı yerinde kaldı. Hatalı kod içeren toplu işlemde USD satırı yazılmadı. Düzeltilen 27 kayıt için ikinci sayfa 2 satır, CSV ve yazdırma verisi 27 satır içerdi. Beklenen gider 333,45 USD idi. Pasif kapsamda yeni kayıt reddedildi; önceki tutara erişim korundu.
- [.NET testleri](tests) dosyayı yeniden açarak Excel miktar, tutar, tarih, saat, RTL, filtre ve formül davranışını kontrol eder.
- [Gezinme](frontend/e2e/browser.spec.ts) ve [rol testleri](frontend/e2e/roles.spec.ts): doğrudan adresler, geri/ileri, yenileme, logoyla dönüş, ayrı kapsam bağlantısı, menü daraltma, mobil açma ve 360/390 piksel genişlikler. Şube görünümünden bağlamsal rapora, genel rapora, geri/ileri ve logoya geçişte ek `workspace` isteği sayısı 0 olarak doğrulandı. Eski kod sayfa adını istek anahtarına katıyordu. Bu gözlem ağ süresi veya üretim hızlanması ölçümü değildir.
- Türkçe aktarım ve ürün eşleme, üç dilde gösterge paneli ve rapor ekranı yerel Chrome'dan alındı. Genel sayfa, Arapça yön ve yazdırma görünümü görsel olarak incelendi. 27 hareketli deneme raporunun yazdırma görünümünden Chrome ile A4 PDF üretildi. Yazıcı donanımı sınanmadı.

## Tekrarlama

1. [Kurulum](README.md#yerel-başlangıç) adımlarını izleyin. Temiz bir yerel örnek veritabanı kullanın. Testler kullanıcı, şirket ve hareket ekler; aynı veritabanında ardışık denemeler kayıt sayılarını değiştirebilir. Hazırlık betiği var olan veritabanını silmez.
2. Sunucu, mock ve Vite açıkken dördüncü bir PowerShell penceresinde depo kökünden çalıştırın. İlk pencerede belirlediğiniz **geçici demo** parolasını kullanın. Testler `/api/local-test` yanıtı 204 değilse ilerlemez.

~~~powershell
$env:CBM_TEST_PASSWORD = [System.Net.NetworkCredential]::new('',(Read-Host 'Gecici demo parolasi' -AsSecureString)).Password
dotnet test --no-build
npm.cmd --prefix frontend run test:api
Start-Sleep -Seconds 61
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run lint
~~~

Geçişi ayrıca sınamak için ayrı bir PowerShell penceresinde yerel PostgreSQL parolasını `PGPASSWORD` olarak [kurulumdaki gibi](README.md) girin. Sonra `./scripts/Test-Upgrade.ps1 -Port 5432 -User postgres` çalıştırın. Betik yeni bir yerel veritabanını önce 014 seviyesine getirir, yapay geçmiş kayıtları ekler ve 015 sonrasını denetler. Mevcut veritabanlarına dokunmaz.

Bekleme, aynı IP'den yapılan giriş ve kayıtların ortak dakikalık sınırına takılmamak içindir. Çalışan yürütülebilir dosya Windows'ta kilitliyse yeniden derlemeden önce ilgili yerel süreci durdurun. Geliştirmede bir derleme mock dosya kilidi nedeniyle başarısız oldu; süreç durdurulup derleme ve testler yeniden çalıştırıldı.

## Kapsam dışı ve bekleyen doğrulamalar

Supabase yönetim panelinden zaman noktasına geri yükleme (PITR) kullanılabilirliği doğrulanmadı. Ana veritabanı üzerine geri yükleme yapılmadı. Mevcut Supabase hesabıyla başarılı kullanıcı girişi, gerçek ticari sağlayıcı, dış ağ TLS/vekil kurulumu, yüksek hacim, Firefox/Safari, fiziksel mobil cihazlar ve fiziksel baskı bu çalışmada sınanmadı.
