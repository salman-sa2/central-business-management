# CBM Projesinin Durumu

Son güncelleme: 23 Aralık 2026

## Sunum öncesinde bekleyen konu: Mock REST API uyumluluğu

Nova Electronics – İstanbul şubesinin satış, alış, gider ve iade uç noktaları, 5 ve 6 Nisan 2026 verileri için yerel ortamda başarıyla yanıt verdi. Ancak **Supabase’e bağlı arayüzden bu örnek sağlayıcıyla eşitleme yapılamıyor**. Örnek sağlayıcı yerel bir adreste HTTP üzerinden çalışıyor ve şube ile işlem türünü sorgu parametreleriyle belirliyor. [Bağlayıcı](backend/Services/Connector.cs) ise kaydedilen adresin genel bir alan adı kullanan, sorgu parametresi içermeyen bir HTTPS adresi olmasını gerektiriyor. Otomatik benzetim modu yalnızca izole yerel test ortamında kullanılabiliyor.

**Sunumdan önce yapılması gerekenler:** Her işlem türü için uyumlu uç noktalar hazırlayın veya eşitlemeyi izole ortamda gösterin. Ardından güvenlik kontrollerini devre dışı bırakmadan bağlantıyı ve ön izlemeyi kontrol edin, geçmiş satışların yeniden kaydedilmediğini doğrulayın.

## Manuel inceleme sonucu — beş düzeltme

- **REST API bağlantısı:** Sistem yöneticisi veya şirket yöneticisi mevcut kaynağı düzenleyebilir, işlem türlerini seçebilir ve her tür için bir HTTPS adresi belirleyebilir. Gizli bağlantı bilgileri sunucuda kalır. Kaynağın kimliği ve geçmişi korunur. [Yapılandırma adımları](USER_GUIDE.md#7-rest-api-ve-aktarım-geçmişi).
- **Muhasebeci:** Yalnızca kendi şubesinde CSV / Excel dosyalarını içe aktarabilir, bağlantıyı test edebilir, eşitlemeyi başlatabilir ve aktarım geçmişini inceleyebilir. Kaynakları, ürün eşlemelerini veya kullanıcıları yönetemez. Başka bir kullanıcının kaydını iptal edemez. [Yetki tablosu](ROLES.md).
- **Gösterge paneli:** Ana kartta artık kayıtlı net bakiye gösteriliyor. Tutarlar koyu renkte, para birimi koduyla aynı satırda yer alıyor. Hesaplamalar, filtreler, grafikler ve para birimlerini ayrı tutma yöntemi değişmedi.
- **Oluşturma zamanı:** Görüntüleme saat diliminde oluşturma günü ile işlem günü aynıysa yalnızca saat, farklıysa tarih ve saat birlikte gösteriliyor. Veritabanında, dışa aktarılan dosyalarda ve denetim günlüğünde zaman damgaları eksiksiz korunuyor.
- **Profil:** Ad, e-posta, rol, erişim kapsamı ve saat dilimi açık başlıklar altında gösteriliyor. Arapça için sağdan sola yazım yönü destekleniyor.

**Doğrulama:** Derleme ve arayüz denetimi başarıyla tamamlandı. 53 sunucu testi, 16 API testi ve 6 tarayıcı testi geçti. Benzetimin kapalı olduğu geçici bir kopyada, test edilen kaynağın bağlantısı düzenlendikten sonra sekiz kaydın ve kaynak toplamlarının önceki değerlerle aynı kaldığı doğrulandı. Eşitleme ve yinelenen kayıtların önlenmesi, izole bir yerel sağlayıcıyla sınandı. Yeniden başlatmanın ardından 24 HTTP kontrolü geçti. [Test sonuçları](TEST_REPORT.md).

**Çalışma ortamı:** [Arayüz](http://localhost:5174/) ve [sunucu](http://localhost:5201/openapi/v1.json) Supabase ile çalışıyor. Bu turda ana veritabanının şeması veya verileri değiştirilmedi. Salt okunur incelemede iki REST API kaynağı için de gerçek bir adres tanımlanmadığı ve muhasebecinin şubesinde etkin bir aktarım kaynağı bulunmadığı görüldü. Bir yönetici hesabıyla sağlayıcı adreslerinin girilmesi ve şubeye uygun kaynağın etkinleştirilmesi gerekiyor. Gerçek bir ticari sağlayıcı test edilmedi.

## Önceki veritabanı geçişinin durumu — 22 Aralık 2026

[015 geçişi](database/migrations/015_reporting_and_audit.sql) açık onayla ana Supabase veritabanına uygulandı. İşlem 22 Aralık 2026’da Riyad saatiyle 03:02:44’te kesinleştirildi. **Geçişi yeniden çalıştırmayın ve örnek verileri yüklemeyin.**

- Mevcut hesabınızla [uygulamayı açın](http://localhost:5174/). [Sunucu](http://localhost:5201/openapi/v1.json) aynı bilgisayarda çalışıyor. Değişiklikler ana veritabanına kaydediliyor. Bu, yerel bir inceleme ortamıdır; herkese açık bir site değildir.
- İşlem kesinleştirilmeden önce ve sonra, ayrıca bağımsız bir bağlantı üzerinden, 77 satırın özgün sütunlarından hesaplanan özetin ve 11 sıra değerinin aynı kaldığını doğruladık. 8 finansal hareket, 5 satış ve 17 aktarım kaydı değişmedi. Rapor sorgusu iptal edilmemiş 12 hareket, 5.401,50 TRY satış ve 4.801,80 TRY kayıtlı net bakiye döndürdü.
- 12 tablonun tamamında satır düzeyinde güvenlik (RLS) etkinleştirildi. 61 kısıtın ve 32 indeksin geçerli olduğunu, tarayıcı rollerinin tablolara ve sıralara erişemediğini doğruladık. Denetim günlüğü başlangıçta boştu. Geçmiş satışlar kanıt olmadan herhangi bir kullanıcıya bağlanmadı.
- Geçişten önce ve sonra birer şifreli yedek depo dışında saklandı. Her yedek ayrı bir geçici ortama geri yüklendi. Yedekler platform hizmetlerinin tamamını değil, uygulama şemasını kapsıyor. Geri yükleme için aynı Windows kullanıcı profilinin anahtarları gerekiyor. [Geri yükleme adımları](DATABASE.md). Platform panelinde belirli bir zamana geri yükleme özelliğinin kullanılabilirliği doğrulanamadı.
- Derleme ve arayüz denetimi başarıyla tamamlandı. İzole bir veritabanında 45 sunucu testi, 15 API testi ve 5 tarayıcı testi geçti; 22 işlem beklendiği gibi reddedildi. Geçişten sonra sunucu ve arayüz üzerinde yapılan 15 doğrudan kontrol de geçti. Üç dili ve Arapçanın sağdan sola görüntülendiğini doğruladık. Başarılı oturum açma, roller ve yazma işlemleri yalnızca izole ortamda sınandı. Mevcut hesapların giriş bilgilerini değiştirmedik. [Test sonuçları](TEST_REPORT.md).
- Ek bir bulut projesi veya kalıcı bir yerel veritabanı oluşturmadık. Başlangıç verisi betiklerini çalıştırmadık ve geçmiş kayıtları silmedik. Değişiklikler Git geçmişine kaydedilmedi ve GitHub’a gönderilmedi.

## Uygulama planı ve ilerleme kaydı

1. **İnceleme (tamamlandı):** Kaynak kod, belgeler, testler ve Git durumu incelendi. Önceki turdaki kaynak kodun bir kopyası yerel Git çalışma alanında saklandı. Kullanıcının ek test dosyasına dokunulmadı. İlk derleme, 22 test ve arayüz denetimi başarıyla tamamlandı. Şifreli, salt okunur bağlantıyla yapılan katalog incelemesinde `012–014` geçişlerinin etkilerinin mevcut olduğu ve 11 tabloda RLS’nin etkin olduğu görüldü. İki tarayıcı rolüne doğrudan verilmiş bir izin görünmüyordu. Bu geçişleri yeniden uygulamayın.
2. **Veri ve güvenlik:** Özgün para birimini, işlemi yapan kullanıcıyı ve denetim günlüğünü saklamak için ek geçiş. Para birimi dönüştürmeden ayrı toplamlar hesaplama. Kullanıcı dizinine erişimi role göre yetkilendirme.
3. **Entegrasyon ve raporlama:** Her kaynak için bağlayıcının desteklediği işlemleri tanımlama, şubelere özel örnek veriler hazırlama, doğrulamayı sıkılaştırma ve sorgu, rapor ve dışa aktarma işlemlerini ortak bir yapıda birleştirme.
4. **Arayüz:** Sabit menü çubuğu, açıkça belirtilen erişim kapsamı, kullanıcı ve denetim sayfaları. Gösterge panellerini, işlem ve yönetim ekranlarını ve yazdırma düzenini yeniden tasarlama.
5. **Doğrulama:** İzole yerel ortamda çalıştırma, regresyon testleri, her dil için gerçek ekran görüntüleri ve Türkçe kılavuzlar.

Aşağıda önceki aşamalar sırasıyla belgelenmiştir. Başlangıçta yalnızca yerel çalışma için izin verilmişti. Yukarıda açıklanan uygulama için daha sonra ayrıca onay alındı.

### İkinci ve üçüncü aşamalar — sunucu mantığı

Yerel `015_reporting_and_audit.sql` geçişi eklendi. Para birimlerinin ayrı tutulması ve hareketlerin işlemi yapan kullanıcılarla ilişkilendirilmesi sağlandı. Denetim günlüğü `Data/Auditing.cs` içinde, kullanıcı dizini yetkileri ise `AccountsController` içinde düzenlendi. Satışlar aktarım günlüğüne bağlandı. Raporlar, dışa aktarma işlemleri ve dört işlem türünü destekleyen bağlayıcı güncellendi. Çözüm uyarısız derlendi ve 22 test geçti. Sonraki adım: Önce geçişi izole bir veritabanında denemek, ardından arayüz üzerinde çalışmak. Bu aşamada Supabase’de değişiklik yapılmadı.

### Dördüncü ve beşinci aşamalar — arayüz ve gezinme

`App.tsx`, stil dosyaları ve `ui.tsx` yeniden tasarlandı. Kullanıcı dizini ve denetim günlüğü için `Directory.tsx` eklendi. Menü görünür kalıyor ve genel bağlantılar varsayılan kapsamı açıyor. Kuruluş ağacı isteği artık sayfa geçişlerine değil, yapılan değişikliklere bağlı. Okuma istekleri iptal edilebiliyor. `Reports.tsx` dosyasına para birimi, zaman, işlemi yapan kullanıcı, filtreleme ve yazdırma desteği eklendi. Yönetim ve işlem ekranları iyileştirildi. Yerel ortamda sıfırdan veritabanı geçişi başarıyla tamamlandı. 10 API testi ve 4 Chrome testi geçti. Derleme ve denetim başarılı oldu. Sonraki adım: Test kapsamını genişletmek, farklı dillerdeki ekran görüntülerini ve yazdırma görünümünü incelemek, ardından kılavuzları hazırlamak.

### Altıncı ve yedinci aşamalar — entegrasyon ve Arapça yerelleştirme

- Toplu aktarım onayı artık tek bir işlemde gerçekleşiyor: Satırların ya tamamı kaydediliyor ya da hiçbiri kaydedilmiyor. Hata durumunda, varsa satır numarası ve ilgili referans belirtiliyor. Yerel hizmet farklı şubeler için dört işlem türünü de destekliyor. Üretim ortamında desteklenen işlemler sunucudan yapılandırılıyor. Bağlantı sırasında sağlayıcı adreslerinin denetlenmesi ve ürün eşlemelerinin geçmiş satışları değiştirmeden sonraki işlemler için düzenlenmesi sağlandı.
- Aynı veritabanı okuma görünümü içinde sayfa ayrıntıları ile SQL özetleri ayrı sorgulara ayrıldı. Dışa aktarma ve yazdırma sınırı 10.000 satırdır. Excel dosyasında sayılar ve tarihler kendi hücre türleriyle saklanıyor. Ekrandaki tarih gösterimi, dil değiştirme ve sayfa yönü düzenlendi.
- Örnek sağlayıcı hizmeti yürütülebilir dosyayı kilitlediği için bir derleme denemesi başarısız oldu. Yerel süreç durdurulduktan sonra derleme uyarısız tamamlandı. Yeni bir yerel veritabanında 42 sunucu testi ve 13 API testi geçti. Rapor tablosunun sıralaması değiştirilmeden önce 5 tarayıcı testi geçti. Sonraki adım: Ekran görüntülerini yeniden almak, son tarayıcı kontrolünü yapmak ve kılavuzları tamamlamak.

### Sekizinci aşama — doğrulama ve yerel teslim

- Çözüm hatasız ve uyarısız derlendi. 42 `.NET` testi, 14 `API` senaryosu ve 5 `Chrome` senaryosu geçti. Başarısız veya atlanan test olmadı. Arayüz derlemesi ile `Oxlint` ve `Prettier` denetimleri başarıyla tamamlandı. Ekran görüntüleri alındıktan sonra yeniden derleme yapıldı.
- Şubelerin birbirinden bağımsız çalışması, kullanıcı ataması, denetim ve geçmişi koruyarak devre dışı bırakma işlemleri sınandı. 27 hareketlik örnekte ikinci sayfada 2 hareket gösterildiği, dışa aktarma ve yazdırma çıktılarının ise 27 hareketin tamamını içerdiği doğrulandı. Sınanan gezinme dizisinde kuruluş ağacı için ek istek yapılmadı. Üretim ortamındaki hız ölçülmedi.
- [Ön izleme klasörüne](frontend/public/screens) sekiz gerçek ekran görüntüsü kaydedildi. Arapça arayüz, genel arayüz ve yazdırma görünümü incelendi. 27 hareketin yazdırma düzeninden yerel ortamda örnek bir `PDF` dosyası oluşturuldu. Düzenleme sırasında takvim biçimi tarayıcı ayarlarına göre değişebilir.
- [Proje belgeleri](README.md), [kullanıcı kılavuzu](USER_GUIDE.md), [kurulum](INSTALLATION.md), [teknik dokümantasyon](TECHNICAL.md), [veritabanı](DATABASE.md), [yetkiler](ROLES.md) ve [test sonuçları](TEST_REPORT.md) Türkçe olarak güncellendi. Üniversite için hazırlanan proje tanımının içeriği korunarak yazı yönü düzenlendi. Özgün çizim, yeni geçiş sonrası şemayı göstermiyor.
- Başlıca değişiklikler: [sunucu](backend/Controllers), [hizmetler](backend/Services), [veri modelleri](backend/Models), [denetim](backend/Data/Auditing.cs), [örnek sağlayıcı](mock/Program.cs), [arayüz kaynak kodu](frontend/src), [tarayıcı ve API testleri](frontend/e2e) ve [sunucu testleri](tests).
- 16 yerel belge, `markdown-it` kullanılarak düzenleyicinin ön izleme stilleriyle ve `GFM` benzetimiyle görüntülendi. Metin yönü, bağlantılar ve tablolar kontrol edildi. Bu benzetim, düzenleyicinin içinde veya belgelerin barındırıldığı sitede doğrudan ön izleme yapıldığı anlamına gelmiyor.
- Yeni geçiş uygulanmadan önce gider ve satış kayıtları eklenmiş yerel bir veritabanında [yükseltme denemesi](scripts/Test-Upgrade.ps1) de başarılı oldu. Geçmiş tutarlar ve zaman bilgileri değişmedi. Kayıtların para birimi Türk lirası olarak korundu. Eski satışlara kanıtsız kullanıcı ataması yapılmadı.

### Dokuzuncu aşama — geçiş hazırlığı ve geri yüklemenin doğrulanması

**Hazırlık aşamasında:** Proje sahibi, geçmiş hareketlerin Türk lirası cinsinden örnek veriler olduğunu ve şirketlerle iş birimlerinin başlangıçta etkin olacağını doğruladı. Şubelerin durumunu değiştirmedik.

- [015 geçişi](database/migrations/015_reporting_and_audit.sql) yerel ortamda güncellendi. Geçiş, denetim tablosu, bu tablonun sırası ve tetikleyici işlevleri üzerindeki izinleri kısıtlıyor. Tarayıcı rollerinin sıra izinlerini yalnızca uygulamaya ait sıralardan kaldırıyor. `service_role` rolü, mevcut 11 sıra üzerindeki kullanım iznini koruyor ancak sıra değerlerini doğrudan okuyamıyor veya yeniden ayarlayamıyor.
- Şube, kaynak ve aktarımın birbiriyle uyumlu olmasını sağlayan bileşik kısıtlar eklendi. Kullanıcı ve denetim kaydının şubenin bağlı olduğu şirketle eşleşmesi için kontroller getirildi. Geçiş, ilişkili kaydın başka bir şirkete taşınmasını engelliyor. Bu aşamada ana veritabanındaki izinler henüz değiştirilmemişti.
- [Örnek sağlayıcı](backend/Services/Connector.cs) yalnızca geliştirme modunda ve belirlenen yerel test veritabanıyla çalışıyor. [Aktarım hizmeti](backend/Services/Integration.cs), aynı kaynaktaki iki eski satışın yeni kimliklerle tekrar aktarılmasını hem ön izlemede hem de onay aşamasında reddediyor. Geçmiş kayıtlar değiştirilmiyor ve satışlara kanıtsız kullanıcı ataması yapılmıyor.
- Uygulama şemasının [şifreli yedeği](scripts/Backup-Supabase.ps1) depo dışında alındı. PostgreSQL 17.12 kullanılarak yedeğin bütünlüğü ve iki izole hedefe geri yüklenebildiği [başarıyla doğrulandı](scripts/Test-SupabaseBackup.ps1). Yedek, aynı Windows kullanıcı profilinin anahtarlarına bağlıdır ve platform hizmetlerinin tamamını kapsamaz. Ek bir proje oluşturulmadı ve ücretli hizmet kullanılmadı.
- 77 satırın [özgün sütunlarından hesaplanan özet](database/checks/015_snapshot.sql) ve 11 sıra değeri kaynakta, geri yüklenen kopyada ve deneme amaçlı yükseltme sonrasında aynı kaldı. 8 finansal hareket, 5 satış ve 17 aktarım kaydı korundu. Hem açıkça verilen geri alma komutu hem de işlem kesinleştirilmeden önce kasıtlı olarak oluşturulan hata sonrasındaki geri alma başarılı oldu. Geçişin ikinci kez uygulanması reddedildi.
- Derleme uyarısız tamamlandı. 45 sunucu testi, 15 API testi ve 5 tarayıcı testi geçti. [Veritabanı testlerinde](tests/015_restore_checks.sql) izin verilmeyen 22 işlem reddedildi. Arayüz ve bağımlılık kontrolleri başarıyla tamamlandı. [Test ayrıntıları](TEST_REPORT.md).
- Test için onaylanan geçiş dosyasının `SHA-256` özeti: `17D94B61860BDAEF88F2F40BDF1230E8DAE670672DF7A5660C195F3161883901`.

### İncelemenin sınırları

Gerçek bir harici ticari hizmet ve fiziksel yazıcıyla baskı test edilmedi. Zamanlanmış eşitleme ve para birimi dönüştürme özelliği yoktur. Bekleyen davetler için kalıcı bir liste bulunmuyor. Yönetim katalogları kullanıcının erişim kapsamına göre yükleniyor. Yalnızca sunucuyu ve arayüzü yeniden başlatmanız gerekirse [çalıştırma adımlarına](INSTALLATION.md) bakın.
