# CBM sunum akışı

## Supabase ile son inceleme

[Uygulamayı](http://localhost:5174/) açın. Mevcut hesabınızla giriş yapın; erişiminize açık şirketten iş birimine ve şubeye ilerleyin. Raporlarda TRY seçip tarih aralığını tüm geçmişi içerecek şekilde ayarlayın. Geçiş anında tüm kuruluşların toplamı 5.401,50 TRY satış ve 4.801,80 TRY kayıtlı net bakiyeydi. Rol ve filtreler sonucu değiştirebilir. Eski ayrıntılı satışlarda aktör alanının boş olması beklenir. Bu ortamda eski dosyaları yeniden içe aktarmayın ve mock çalıştırmayın.

## Bağımsız yerel örnek

[Kurulum](INSTALLATION.md) ile oluşturulan bağımsız örnek veritabanını kullanın. Aşağıdaki adresler yalnız yerel örnek hesaplardır. Parola, hazırlık sırasında girilen geçici değerdir.

| Rol | Örnek adres |
|---|---|
| Yönetici | `admin.nova@example.test` |
| Şirket yöneticisi | `manager.nova-demo@example.test` |
| Şube müdürü | `manager.ankara@example.test` |
| Muhasebeci | `accountant.izmir@example.test` |

1. Yöneticiyle Nova Group → Nova Fashion → İzmir yolunu seçin. 5 Nisan 2026 için 7.250 TRY satış ve 140 TRY giderin 7.110 TRY kayıtlı net bakiye verdiğini gösterin. Logo ile genel kapsama dönün.
2. Şirket yöneticisinin diğer şirketi göremediğini doğrulayın. Nova Furniture için `ITEM-A01` ile `PRD-003` bağlantısını inceleyin.
3. Şube müdürüyle [hatalı dosyayı](samples/invalid.csv) ön izleyin. Ardından [satış dosyasını](samples/furniture.csv) onaylayın. Aynı dosyayı yeniden ön izleyerek tekrarı gösterin. Örnek veritabanında daha önce test çalıştıysa ilk deneme de tekrar olabilir.
4. Şirket yöneticisiyle Nova Electronics altında iki şubenin 5–6 Nisan 2026 API hareketlerini karşılaştırın. Geçmişten başlatan kişiyi ve sonucu kontrol edin.
5. Muhasebeciyle bir gider kaydedin, para birimini değiştirmenin ayrı bakiye oluşturduğunu gösterin. Rapor süzün, XLSX ve A4 ön izlemeyi açın. Kullanıcı dizininin görünmediğini ve Arapça yön değişimini kontrol edin.

Sunumda gerçek müşteri bilgisi, parola veya davet kodu göstermeyin. [Tam kullanıcı kılavuzu](USER_GUIDE.md).
