# Veritabanı ve geçiş kılavuzu

## Şema

PostgreSQL'de `public` şeması kullanılır. Büyük/küçük harf içeren kimlik adlarını SQL'de çift tırnakla yazın. [Özgün diyagram](Project%20Description/DB_Diagram.jpeg) ilk 11 tabloyu gösterir; `015` ile tablo sayısı 12 olur.

| Tablolar | İlişki ve koruma |
|---|---|
| `companies`, `business_units`, `branches` | Her şube bir iş birimine, her iş birimi bir şirkete bağlıdır. Pasif üst birim altındaki operasyonu engeller; geçmiş kayıt silinmez. |
| `users`, `roles` | Rol ve şirket/şube ataması. E-posta için küçük harfe göre benzersiz indeks. Oturum sürümü `updated_at` ile karşılaştırılır. |
| `products`, `data_sources`, `product_mappings` | Ürün iş birimine, veri kaynağı şubeye bağlıdır. Aynı kaynak ve dış kod çifti benzersizdir. Bir ürünün birden çok dış kodu olabilir. |
| `financial_records` | Manuel kayıt ve dosya/API özetleri. `created_by`, isteğe bağlı `"import_logID"`, `external_id`, `currency`; iptalde `void_at`, `void_by` ve `void_reason`. |
| `sales_transactions` | Ayrıntılı satış, ürün, miktar, birim fiyat, toplam ve para birimi. Yeni satırın `import_id` alanı `import_logs` kaydına gider. |
| `import_logs` | Şube, kaynak, yöntem, işlem türü, başlama/bitiş, sayılar, sonuç, hata kodu ve başlatan. |
| `audit_events` | Kullanıcı, şirket, şube, nesne, olay, sonuç ve zaman. Güncelleme, silme ve tabloyu boşaltma tetikleyiciyle engellenir. |

Dış kimlikler satış ve finans tablolarında kaynakla birlikte, boş olmayan değerler için benzersizdir. Tablolar arası kontrol uygulamanın aynı şube kilidi altında yapılır. Çapraz şube eşlemeleri ve rol kapsamları ayrıca sunucuda doğrulanır; doğrudan SQL ile yazma bu kontrollerin yerine geçmez.

## Para ve zaman

- `cbm_currency` alan türü iki ondalıklı `TRY SAR USD EUR GBP AED CAD AUD CHF QAR EGP CNY` kodlarını kabul eder. Tutarlar `numeric(14,2)` olarak saklanır. Yeni kod için veritabanı alan kısıtı ve sunucu listesi birlikte değerlendirilmelidir.
- Mevcut tutarlar TRY kalır. `companies.reporting_currency` yalnız yeni kaydın varsayılanıdır. Her satır kendi kodunu saklar. Döviz kuru, dönüşüm veya farklı para birimlerinden genel toplam yoktur.
- Finansal işlem günü `date`, olay zamanları `timestamptz` olarak saklanır. Ayrıntılı satışlardaki eski zaman damgası modelinde gün sınırı `Asia/Riyadh` olarak korunur. Görüntüleme bölgesi değiştirilince kayıt günü taşınmaz. Aktarım geçmişi tarih filtresi görüntüleme bölgesindeki gün başlangıcından ertesi gün başlangıcına kadardır.
- Eski ayrıntılı satışta güvenilir aktarım bağı yoksa `import_id` boş kalır. Kullanıcı tahmini yapılmaz. Kullanıcı pasif olsa da kimlik bağlantısı korunur; ad, güncel kullanıcı kaydından okunur.

## Geçiş sırası

Yeni yerel veritabanında [hazırlık betiğini](scripts/Prepare-Local.ps1) kullanın. [SQL dizininde](database/migrations) `001–011` temel şemadır. `004_Edit_And_Add_Columns` uzantısızdır; yalnız `*.sql` seçmek hatalıdır. `001` içindeki veritabanı hedefi yerel betikte yalnız yeni veritabanına uyarlanır. `012` tarayıcı rollerinin doğrudan erişimini kapatır ve RLS açar. `013` benzersizlik ve tarih indekslerini, `014` gerekçeli iptali getirir.

[015_reporting_and_audit.sql](database/migrations/015_reporting_and_audit.sql) tek işlemde çalışır. Proje sahibi mevcut 8 finansal kayıt ve 5 ayrıntılı satışın TRY cinsinden örnek veri olduğunu ve şirketlerle iş birimlerinin etkin başlamasını doğruladı. Şubelerin mevcut etkinlik durumu değişmez. Eski satışın aktarımı ve eski aktarımın işlem türü boş kalır. Daha sonra veri değişirse bu varsayımları yeniden kontrol edin.

- İki benzersiz anahtar ve beş bileşik yabancı anahtar, aktarımın ve hareketlerin aynı kaynak/şubeyi göstermesini zorunlu kılar. Aktarım boş olsa da kaynak/şube kontrolü geçerlidir. Önceki kısıtlar kaldırılmaz.
- Kullanıcı veya denetim olayındaki şube ilgili şirkete ait olmalıdır. İlişkili kullanıcı, hareket, aktarım veya denetim geçmişini başka şirkete taşıyan üst ilişki değişiklikleri engellenir. Satışı veya ürün eşlemesi bulunan şube başka bir iş birimine taşınamaz. Ürün seçimleri, eşleme yetkisi ve kayıt türüne göre iş kuralları ayrıca uygulamada doğrulanır.
- Altı sorgu indeksi, iki benzersiz indeks ve denetim birincil anahtarı eklenir. RLS ve [sıra izinleri](SECURITY_REPORT.md) işlem bitmeden denetlenir. Kilit bekleme sınırı 5 saniye, ifade başına zaman aşımı 60 saniyedir. Alan türü kısıtları tabloyu yeniden yazdırabilir; sıradan indeks oluşturma yazmaları engeller. Bakım penceresi gereklidir.

Yerel [geçiş provası](scripts/Test-Upgrade.ps1) önce 014 seviyesinde geçmiş veri oluşturur. Tutarların ve zamanların korunmasını, eski satışın aktarım bağı olmamasını ve denetim tablosunda RLS durumunu kontrol eder. [Çalıştırma adımları](TEST_REPORT.md).

### Supabase uygulama yedeği ve geri yükleme

Ana veritabanı mevcut Supabase projesidir. Windows PowerShell 5.1, güvenilir PostgreSQL 17 istemci araçları ve doğru projenin .NET User Secrets içindeki `ConnectionStrings:Postgres` oturum havuzu bağlantısı gerekir. Betik terminaldeki başka bir bağlantı ayarını kullanmaz. Önce proje kimliğini Dashboard ile karşılaştırın. Parolayı komut satırına yazmayın.

~~~powershell
$bin = 'C:\Program Files\PostgreSQL\17\bin' # kurulu dizine uyarlayın
./scripts/Backup-Supabase.ps1 -PgBin $bin
# Betiğin bildirdiği yolu ve ayrı sakladığınız güvenilir SHA-256 değerini girin:
$archive = Read-Host 'Şifreli arşiv yolu'
$sha = Read-Host 'SHA-256'
./scripts/Test-SupabaseBackup.ps1 -PgBin $bin -Archive $archive -ExpectedHash $sha
~~~

[Yedekleme](scripts/Backup-Supabase.ps1) `VerifyFull`, 5432 ve `pg_dump -Fc --schema=public` kullanır. Küçük uygulama arşivi bellekte Windows DPAPI / CurrentUser ile şifrelenir ve Git dışında yalnız kullanıcıya açık `%LOCALAPPDATA%\CBM\Backups\public-<UTC>` dizinine yazılır. [Doğrulama](scripts/Test-SupabaseBackup.ps1) dosya özetini, şifre çözmeyi, tablo ve sıra listesini, para birimi alan türünü ve arşivin tamamının okunmasını sınar. Eski yedek 11, yeni yedek 12 tablo ve sıra içerir. Aynı Windows profilindeki DPAPI anahtarları gerekir. Profil kaybına karşı yalnız bu kopyaya güvenmeyin. Auth, Storage dosyaları, diğer şemalar ve küme rolleri kapsam dışıdır. [Supabase yedekleri ve PITR](https://supabase.com/docs/guides/platform/backups) panelden ayrıca kontrol edilmelidir.

**Yalnız izole geri yükleme provası:** Geçici, SCRAM korumalı, yalnız `127.0.0.1` dinleyen PostgreSQL 17 kümesinde yerel yönetici `cbm_lab` ile çalışın. Boş `cbm_trial_restore` veritabanı sahibi `postgres` olmalıdır. Deneyde `postgres` ve `service_role` superuser olmadan BYPASSRLS kullanır; `supabase_admin`, `anon`, `authenticated` rollerini de temsil edin. Bunlar üretimde çalıştırılacak kurulum adımları değildir.

~~~powershell
$labPassword = Read-Host 'Geçici cbm_lab parolası' -AsSecureString
./scripts/Test-SupabaseBackup.ps1 -PgBin $bin -Archive $archive -ExpectedHash $sha -RestoreToLabPort 55491 -LabPassword $labPassword
~~~

Betik yalnız bu boş yerel hedefi kabul eder. Mevcut `public` şemasını yeniden oluşturmaz; sahiplik ve izinleri koruyarak tek işlemde geri yükler. [Salt okunur karşılaştırma](database/checks/015_snapshot.sql) ilk 11 tablonun eski sütunlarını kapsar; yeni alanları ve denetim geçmişini ayrıca kontrol edin. **Yalnız 014 yedeğinin deney kopyasında** geçiş provası için `SET ROLE postgres` ile 015 çalıştırılabilir. 015 sonrası arşive tekrar uygulamayın. [Olumsuz testler](tests/015_restore_checks.sql) geçiş anındaki veri dağılımı ve boş denetim tablosu için hazırlanmıştır; yalnız ayrı `cbm_lab` oturumunda, geçici kopyada çalıştırın. Geri alma sırasında sıra ilerleyebilir.

### Tamamlanan Supabase geçişi — tekrar çalıştırmayın

22 Aralık 2026, 03:02:44 (Riyad): mevcut Supabase PostgreSQL 17.11 veritabanında yalnız 015 uygulandı. Dosya SHA-256: `17D94B61860BDAEF88F2F40BDF1230E8DAE670672DF7A5660C195F3161883901`.

1. Devam eden aktarım veya çakışan yazma görülmedi. Geçiş öncesi şifreli arşiv (`pre015-20261221-235511-196Z`) ayrı bir PostgreSQL 17.12 kümesine geri yüklendi. Aynı doğrulama koşulları önce bu kopyada sınandı.
2. İşlem içinde 11 tabloya yazma kilidi alındı. Eski alanların özeti ve sıra değerleri şema değişiminden önce ve işlem tamamlanmadan hemen önce karşılaştırıldı. İzin, kısıt ve bütünlük doğrulamaları geçtikten sonra işlem tamamlandı.
3. Bağımsız bir bağlantıda 77 satırın özeti, 11 eski sıra, 12 tabloda RLS, 61 kısıt ve 32 indeks doğrulandı. Yeni arşiv (`public-20261222-000639-724Z`) ayrı bir boş kümeye geri yüklendi. [Test sonuçları](TEST_REPORT.md).

Güncel durumu okumak için:

~~~sql
SELECT current_database(), current_user, to_regclass('public.audit_events'),
       to_regtype('public.cbm_currency');
SELECT table_name, column_name FROM information_schema.columns
WHERE table_schema='public'
AND column_name IN ('external_id','void_at','reporting_currency','currency','import_id','record_type');
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public';
~~~

### Geri dönüş

İşlem tamamlanmadan hata oluşursa işlemi geri alın; kısmi betiği tekrarlamayın. Başarıdan sonra yeni sütunları veya denetim kayıtlarını silmeyin. Yeni para biriminde kayıt oluşmuşsa önceki yazılım bunları TRY sanabilir: eski sürümü doğrudan açmayın. Yazmayı durdurun, olay sonrası veriyi koruyun, doğrulanmış yedeği ayrı ortama geri yükleyip farkları uzlaştırın veya ileri yönlü düzeltme uygulayın. Uzak geri yükleme bu çalışma kapsamında denenmedi.
