# Güvenlik ve dağıtım notları

Bu belge kod incelemesi ve [yerel testlerin](TEST_REPORT.md) kapsamını açıklar; bağımsız bir sızma testi veya güvenlik sertifikası değildir.

### Supabase üzerinde 015 sonrası doğrulama — 22 Aralık 2026

- Geçiş öncesinde tarayıcı rollerinin 11 sıra üzerinde izni vardı. Geçişten sonra bağımsız, salt okunur bir oturumda 12 tablonun tamamında RLS açık ve politika sayısı sıfır bulundu. `anon` ve `authenticated` için tablo, sütun ve sıra erişimi yok. `service_role` eski 11 sırayı kullanabiliyor; denetim tablosuna ve sırasına erişemiyor.
- [015](database/migrations/015_reporting_and_audit.sql) yalnız CBM birincil anahtar sıralarını hedefler. Tarayıcı rollerinin ve `PUBLIC` grubunun erişimini kaldırır. `service_role` için eski sıralardaki mevcut `USAGE` korunur, okuma ve `setval` yetkileri kaldırılır. Yeni denetim tablosu, sırası ve üç tetikleyici işlevi bu rollerin hiçbirine açık değildir. Şema genelindeki varsayılan izinler değişmez; yeni nesnelerde tekrar denetleyin.
- Denenen bağlantı tablo sahibi `postgres` rolünü kullanıyor. Bu rol ve `service_role` RLS'yi atlayabilir. Denetim tetikleyicisi normal değişiklikleri engeller, yönetici müdahalesine dayanıklı bir arşiv değildir. Başka çalışma zamanı rolüne geçmeden önce açık izin ve politika tasarlayın; tarayıcı erişimi açmayın.
- Şifreli yedek, kullanıcı parola özetleri dahil uygulama verilerini içerir. [Kurtarma ve anahtar sınırları](DATABASE.md) geçerlidir. Önceki test kümesinin kopyası ve geri yüklenen Supabase verileri birbirinden ayrı tutuldu.

### Diğer kontroller

- **Oturum:** ASP.NET Core PasswordHasher ve Data Protection kullanılır. Cookie `HttpOnly`, `SameSite=Strict` ve üretimde `Secure` özelliklidir. Dört saatlik süre kaymaz. Hesap durumu, güncelleme sürümü ve etkin kuruluş her istekte kontrol edilir. Çıkış hesap sürümünü değiştirir.
- **Davet:** Süreli kodun geçerliliği ve davet edenin güncel atama hakkı kabul sırasında denetlenir. Açık kayıt rol seçtirmez. Kod gizlidir; uygulama teslimatı otomatik yapmaz.
- **İstek sınırı:** CORS açılmaz. GET/HEAD dışındaki çağrılarda özel başlık aranır. Giriş ve kayıt için IP başına dakikada 12 istek, aktarımlarda aynı anda iki istek sınırı vardır. Üretim vekilinde gerçek istemci adresini güvenilir kaynaktan çözümleyin.
- **Nesne erişimi:** Sunucu rol ve kapsamı veritabanından alır. Salt okunur geçmiş, operasyonel erişimden ayrıdır. Kullanıcı dizini parola özeti döndürmez. Yetkiler için [rol tablosuna](ROLES.md) bakın.
- **Dış bağlantı:** Yalnız `ADMIN` ve kapsamındaki `COMPANY_MANAGER` işlem türüne göre HTTPS URL kaydedebilir. URL içinde kullanıcı bilgisi, IP adresi, sorgu ve fragment kabul edilmez. Bağlantı anında DNS sonuçları denetlenir; özel ağ hedefleri, yönlendirme, cookie ve proxy kullanımı engellenir. Boyut ve süre sınırları uygulanır. Bearer yalnız eşleşen sunucu adresine gönderilir. Şube müdürü ve muhasebeci adres seçemez veya göremez. Dağıtımda sağlayıcı alan adlarını ve dış ağ çıkışlarını da sınırlandırın. Geliştirme mock'u yalnız geri döngü adresindedir.
- **Veri ve dosyalar:** Aktarım bütünlüğü, dış kimlik indeksleri, şube kilidi ve işlemle korunur. Dosya/ZIP/XML sınırları ve formül kontrolleri uygulanır. CSV hücreleri kaçışlanır, XLSX metinleri formül olarak yazılmaz. Denetim olaylarına parolalar, anahtarlar, kodlar veya istek gövdeleri yazılmaz.
- **Dağıtım öncesi:** Supabase bağlantı adını, sertifikayı ve etkin izinleri [veritabanı kılavuzuyla](DATABASE.md) doğrulayın. Üretim günlüklerinin erişimini sınırlayın; bağlantı dizesini, davetleri ve oturum anahtarlarını depoya koymayın. Mümkünse şema sahibinden ayrı, en az yetkili çalışma zamanı rolü kullanın.
