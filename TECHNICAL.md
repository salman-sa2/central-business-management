# Teknik dokümantasyon

## İstek akışı ve yetki sınırı

1. [React kabuğu](frontend/src/App.tsx) oturum bilgisini ve erişilebilen ağacı alır. `/app/:page?/:scope?/:id?` yolunda `company`, `unit` veya `branch` açıkça seçilebilir. Ana menü kapsam eki taşımaz. Kapsam içindeki Raporlar bağlantısı seçimi korur. Hesap, profil ve denetim görünümü kendi sunucu kapsamına dayanır.
2. [İstemci](frontend/src/api.ts) aynı kökteki `/api` adresini kullanır. JSON ve çok parçalı dosya gönderimi ayrıdır. Cookie tarayıcı tarafından yönetilir. [Okuma kancası](frontend/src/useData.ts) artık geçerli olmayan istekleri iptal eder; StrictMode deneme bağlamasının başlattığı gereksiz okumayı önlemek için isteği sonraki görevde başlatır.
3. Şirket ağacı sayfa geçişlerinde yeniden istenmez. Yapı ve aktarım değişiklikleri sürüm numarasıyla ağacı yeniler. Sayfa verileri oturumlar arasında saklanmaz. Başka sekmede giriş/çıkış olayı alındığında açık uygulama yeniden yüklenir. Başka bir kullanıcının yaptığı değişiklikler için yenileme gerekebilir.
4. [Access](backend/Security/Access.cs), kullanıcının güncel hesabını, oturum sürümünü, rolünü ve izinli kuruluşu doğrular. Denetleyiciler sorguları bu kümeden üretir. Geçmişi görmekle etkin şubede işlem yapmak farklı haklardır.
5. [Denetim katmanı](backend/Data/Auditing.cs), kaydı ve olayını aynı veritabanı işlemine alır. Toplu aktarımda satır başına olay yerine aktarım sonucu tutulur. Davet açma ve daveti kabul ayrı olaylardır. Bir olay nesne kimliği, kullanıcı, kapsam, işlem, sonuç ve UTC zamanı içerir; eski/yeni alan değerlerinin tam kopyası değildir.

## Uç noktalar

Aşağıdaki yollar `/api` altındadır. Yazma isteklerinde `X-CBM: 1` gerekir.

| Yöntem ve yol | Kullanım |
|---|---|
| `POST auth/login`, `GET auth/me`, `POST auth/logout` | Oturum, kişisel profil ve çıkış |
| `GET workspace` | Yetkili şirket ağacı, kaynaklar, türler, para birimleri, saat dilimi; yöneticiler için ürünler ve eşlemeler |
| `GET/POST companies`, `PUT companies/{id}` | Şirket listeleme ve yönetim |
| `companies/{id}/business-units`, `workspace/units/{id}` | İş birimi listeleme, ekleme ve güncelleme |
| `companies/{id}/business-units/{unit}/branches` | Şubeler; güncellemede şube kimliği eklenir |
| `POST workspace/products/{id?}`, `POST workspace/sources/{id?}` | Ürün ve kaynak oluşturma, güncelleme |
| `POST workspace/mappings`, `PUT workspace/mappings/{id}` | Kaynak kodunu eşleme ve yeniden atama |
| `GET accounts?page=1`, `PUT accounts/{id}` | Süzülmüş kullanıcı listesi ve yetkili değişiklik |
| `POST accounts/invite`, `POST accounts/register` | Davet ve kodla hesap açma |
| `GET accounts/audit?page=1` | Kapsam, nesne ve sayfa ile denetim geçmişi |
| `POST branches/{id}/financial-records`, `POST branches/{id}/financial-records/{record}/void` | Manuel kayıt ve gerekçeli iptal |
| `POST imports/{id}/test?type=SALE`, `POST imports` | Bağlantı testi, ön izleme ve onay |
| `GET reports`, `GET reports?logs=true` | Finansal rapor veya aktarım geçmişi |

Önceki istemciler için sayfasız kullanıcı listesi, şube altındaki kullanıcı işlemleri ve `expenses` yolları korunmuştur. Şube altında doğrudan kullanıcı oluşturma yalnız yetkili şirket/sistem yöneticilerine açıktır; genel kayıt yolu değildir. Arayüz davet kullanır.

## Aktarım protokolü

- [Dosya okuyucusu](backend/Services/Tabular.cs): CSV için UTF-8, Windows-1254 ve Windows-1256; ayraç olarak virgül, noktalı virgül veya sekme. Excel biçimi XLSX'tir. Formül, hata hücresi, geçersiz arşiv veya uygun olmayan dış ilişki kabul edilmez. En fazla 2.000.000 bayt, 2.000 veri satırı, 40 sütun ve hücre başına 1.000 karakter. Büyük dosyaları işlem kimliklerini koruyarak bölün.
- `sourceId` ve `type` zorunludur. Dosya tarafında `file`, `encoding`, `sheet`, `currency` ve `mapping`; API tarafında `from` ve `to` kullanılır. Eşleme JSON nesnesi iç alanı özgün başlığa bağlar. Ön izleme ilk beş satırı, eşlemeyi, sorunları, toplam sayıyı ve uygun olduğunda `digest` döndürür.
- [Normalizasyon](backend/Services/Normalizer.cs): tarih `yyyy-MM-dd` veya `dd.MM.yyyy`; yıl en az 1900, gün en fazla Riyad'da bugün. Arapça ve Farsça rakamlar sayısal alanlarda dönüştürülür. Tutar negatif olamaz; en çok iki ondalık basamak kabul edilir. `1,250` gibi belirsiz yazımlar reddedilir. Ürün kodları ve açıklamalar otomatik çevrilmez.
- [Aktarım hizmeti](backend/Services/Integration.cs) aynı girdiyi `confirm=<digest>` ile yeniden okur. Kaynak sürümü veya normalleştirilmiş içerik değişmişse yeniden ön izleme ister. Onay sırasında şubeye özgü PostgreSQL işlem kilidi alınır. Dış kimlik, etkin kaynak, ürün ve satış çakışmaları yeniden denetlenir. Geçerli satırların tamamı tek işlemde yazılır; kısmi kabul yoktur. Başarısız doğrulama geçmişe hata koduyla yazılır. Başarılı ön izleme tek başına aktarım değildir.
- Ayrıntılı satışta dış kod, pozitif tam sayı adet ve birim fiyat zorunludur. Tutar gönderilmişse çarpımla aynı olmalıdır. Diğer hareketlerde işlem numarası, tarih ve tutar yeterlidir. Aynı dış kimlik aynı kaynakta tekrar kullanılamaz.

### REST sözleşmesi

[Bağlayıcı](backend/Services/Connector.cs) `GET` ile `from` ve `to` sorgu parametrelerini gönderir. Yanıt en fazla 1.000.000 baytlık JSON dizisidir. En fazla 2.000 nesne; değerler dize veya sayıdır. Dönen günler istenen aralıkta olmalıdır.

| Tür | Beklenen alanlar |
|---|---|
| `SALE` | `transactionId`, `sku`, `soldAt`, `qty`, `price`, `currency` |
| `PURCHASE`, `EXPENSE`, `RETURN` | `transactionId`, `date`, `amount`, isteğe bağlı `notes`, `currency` |

Alan adları [sunucu ayarıyla](INSTALLATION.md) değiştirilebilir. Yeni sağlayıcının sabit para birimi belirtilmemişse para birimi yanıt içinde bulunmalıdır. Mevcut `data_sources.configuration` JSON alanındaki `Types` işlem türlerini, `Endpoints` ise tür başına HTTPS URL değerlerini saklar. Kaynağı düzenlemek kimliğini veya geçmiş hareketlerini değiştirmez. Düzenleme formunda dört tür de seçilebilir; aktarımda yalnız seçili ve bağlantısı tanımlı türler gösterilir. Eski boş yapılandırma, varsa sunucu ayarlarını kullanır. Ağ hatası veya 5xx için en çok bir ek deneme yapılır; istek zaman aşımı 6 saniyedir. Yalnız ilgili yöneticilere kaynağa kaydedilen URL değerleri ve sunucuda tanımlı türler gösterilir. Sunucudaki adresler, sırlar ve ham hata yanıtları gönderilmez.

[Mock](mock/Program.cs) şube kimliğini işlem numarası ve tutara yansıtır. `/sales` ve `/movements` 5–6 Nisan 2026 için örnek döndürür. `/sales?scenario=duplicate` ve `/sales?scenario=unknown` kontrollü sağlayıcı örnekleridir; aktarım isteği hedef URL değil kaynak kimliği ve işlem türü taşır. `/products` örnek katalogdur, otomatik ürün eklemez. Eşitleme kullanıcı tarafından başlatılır.

Mock izni uygulama başlarken EF ile aynı bağlantı ayarından belirlenir. [Yerel test koşulları](INSTALLATION.md) dışında yalnız yapılandırılmış HTTPS adresleri kullanılabilir. Test ortamında açıkça girilmiş HTTPS adresi de gerçek bağlantı kontrollerinden geçer. Yalnız yerel mock satışlarında aynı kaynağın eski `E-101` ve `E-102` değerleri sırasıyla `<şube>-SALE-0` ve `<şube>-SALE-1` ile eşdeğerdir. Ön izleme ve kilit altındaki onay iki biçimi de arar; eski satırın kimliği, tutarı ve boş kullanıcı bağı korunur. Bu eşleme gerçek sağlayıcılara, dosyalara veya başka kaynaklara uygulanmaz.

## Raporlama ve çıktı

[Birleşik sorgu](backend/Services/Reporting.cs) iptal edilmemiş finansal kayıtlarla satış satırlarını birleştirir. Eski verilerde aynı şube, gün ve para biriminde hem özet hem ayrıntı varsa ayrıntı önceliklidir; bu karar kaynak filtresinden önce verilir. Yeni kayıtlarda çakışan satış gösterimleri engellenir.

[Denetleyici](backend/Controllers/ReportsController.cs) aynı okuma görünümünde gün, şube, ürün, hareket türü ve para birimine göre SQL özetlerini ve ayrıca sayfa satırlarını alır. Şube tutarları arayüzde kuruş hassasiyetiyle üst gruplara birleştirilir. Net satış = satış − iade. Kayıtlı net bakiye = net satış − alış − gider. Ürün miktarı yalnız ürün koduyla gelen satışlardan hesaplanır.

`company`, `unit`, `branch`, `source`, `from`, `to`, `kind`, `q`, `actor` ve `currency` finansal filtrelerdir. Aktarım geçmişinde ayrıca `status` vardır. Genel görünümde her para biriminin bakiyesi ayrıdır. Seçim yoksa mümkün olduğunda tek şirketin raporlama para birimi, genel kapsamda TRY, veri yoksa mevcut diğer para birimleri arasından ilk kod seçilir. `format=csv`, `format=xlsx` veya `print=true` sayfa sınırını kaldırır. Özet sorgusunda 10.000 grup, çıktıda 10.000 satır üzeri için daha dar filtre gerekir. CSV, UTF-8 BOM ve formül koruması kullanır; XLSX sayısal hücreleri, tarihleri, filtre ve yönü korur. Tarayıcıdaki Yazdır komutu A4 yatay çıktı hazırlar.

## Başlangıç raporuyla ilişki

[Özgün hedef](Project%20Description/Project%20Description.md) şirket hiyerarşisini, farklı kaynakları ve dört rolü tarif eder. İlk diyagram geçmiş tasarımdır; yeni yapının farkları [veritabanı belgesinde](DATABASE.md) açıklanır. Otomatik eşitleme, doğrulanmış ticari sağlayıcı, yapay zekâ ile otomatik eşleme ve muhasebe kârı bu sürümün özellikleri değildir.
