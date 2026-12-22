# CBM kullanıcı kılavuzu

Bu kılavuzdaki görseller, Türkçe arayüzden yerel örnek verilerle alınmıştır. Şirket adları ve bazı ürün açıklamaları kayıt dilinde kalır. Boş kurulumda henüz aktarım yapılmadığı için toplamlar görseldekinden farklı olabilir.

## 1. Oturum açma ve davet

- Hesabınız varsa **Giriş yap** seçeneğinden e-postanızı ve parolanızı girin. Dil menüsünden Türkçe, İngilizce veya Arapçayı seçin. Seçim aynı tarayıcıda hatırlanır.
- İlk kez giriş yapacaksanız yöneticinizden kişisel kod isteyin. **Daveti kabul et** sayfasında adınızı, kodu ve en az 12 karakterlik parolanızı girin. Rol ve kuruluş bilgilerini davet belirler. Kodun süresi 24 saattir. Hesap açıldıktan sonra e-postanızla giriş yapın.
- Menü altındaki adınız profilinizi açar. Ad, e-posta, rol, erişim kapsamı ve saat dilimi ayrı satırlarda gösterilir. Ortak bilgisayardan ayrılırken **Çıkış yap** kullanın. Kod, parola veya oturum bilgisi içeren bir görüntüyü paylaşmayın.

## 2. Doğru kapsamı seçme

**Yönetici** tüm kuruluşlara, **şirket yöneticisi** kendi şirketine, **şube müdürü** ve **muhasebeci** atanmış şubeye açılır. Muhasebeci yalnız kendi şubesinde CSV / Excel aktarımı ve REST API eşitlemesi yapabilir, aktarım geçmişini inceleyebilir. Kullanıcı dizini, denetim günlüğü, veri kaynağı ve ürün eşlemesi yönetimine erişemez. [Yetki tablosu](ROLES.md).

Sol menüdeki oklar şirket ve iş birimini açar veya kapatır. İsme tıkladığınızda o düzeyin paneline gidersiniz. Başlığın üstündeki yolu kontrol edin. **CBM** logosu genel görünümü açar. Panel başlığındaki **Raporlar** bağlantısı seçili kapsamı taşır, ana menüdeki **Raporlar** ise kendi genel görünümünüzden başlar. Telefonda üst çubuktaki menü düğmesini kullanın.

![Nova Group için Türkçe gösterge paneli](frontend/public/screens/tr-dashboard.png)

Büyük kart kayıtlı net bakiyeyi gösterir. Tutar ve para birimi aynı satırdadır. İşlem günü, oluşturulma zamanının profil saat dilimindeki günüyle aynıysa yalnız saat, farklıysa tarih ve saat görünür. CSV, XLSX, yazdırma ve denetim günlüğünde tam zaman bilgisi korunur.

Başlangıç, bitiş, şube, kaynak ve para birimini seçip **Filtrele** düğmesine basın. Tarihler iş günüdür ve iki sınır da dahildir. Grafik son 14 kayıt gününü gösterir. Aşağıda son kayıtlar, yetkiye göre karşılaştırmalar, ürünler ve kaynak durumu bulunur. **Son deneme** başarısız olsa bile **Son başarılı aktarım** daha eski bir zamanı gösterebilir.

## 3. Şirket, iş birimi ve şube

1. Sistem yöneticisi **Yönetim → Şirket** bölümünden ad, açıklama ve para birimini girerek şirket oluşturur. Mevcut kaydı değiştirmek için önce üstten şirketi seçip **Düzenle** düğmesine basın.
2. **İş birimi** sekmesinde şirketi kontrol edin. Ad, sektör ve gerekirse açıklama girin. Bir şirketin farklı faaliyetlerini ayrı birimlere ayırabilirsiniz.
3. **Şube** sekmesinde bağlı iş birimini kontrol edin, şube adını, şehri ve adresi yazın. Kaydettikten sonra menü ağacını kontrol edin.
4. İşlem yapılmayacak kaydı silmek yerine düzenleyip **Etkin** işaretini kaldırın. Üst düzeyi kapatmanın alt şubeleri de etkileyeceğini unutmayın.

## 4. Kaynak, ürün ve eşleme

**Veri kaynağı** altında şirket, iş birimi ve şubeyi seçin. Yeni kaynağa ayırt edici bir ad verin. Manuel, CSV / Excel veya REST API yöntemini ve izin verilen işlem türlerini seçin. Kaynak türü sonradan değişmez. Kullanılmayan kaynağı pasifleştirebilirsiniz.

**Ürünler** bölümünde iş birimi için ürün kodu, ad ve isteğe bağlı kategori girin. Kod veya adla bulun, düzenleyin veya pasifleştirin. Geçmiş satışlar silinmez.

![Dış kod, CBM ürün kodu ve kaynak birlikte görünür](frontend/public/screens/tr-products.png)

**Ürün eşleme** sekmesinde şubenin kaynağını, etkin CBM ürününü ve dosyadaki dış kodu seçin. Örneğin `ITEM-A01` kodu `PRD-003` ürününe bağlanır. Bir ürüne birden çok kod bağlayabilirsiniz. Aynı kaynak ve kod için ikinci eşleme oluşturamazsınız. Yanlış bağlantıda **Düzenle** ile hedef ürünü değiştirip onaylayın. Bu işlem kayıtlı satışların ürün kimliğini değiştirmez. Aynı dosya başka şubeden geliyorsa o şubenin kaynağındaki eşlemeyi de kontrol edin.

## 5. Manuel kayıt

**Manuel kayıt** ekranında birden çok uygun şube varsa seçiminizi yapın. Manuel kaynağı, tarihi, türü ve para birimini kontrol edin. Tutarı pozitif veya sıfır girin. Örneğin `1234,50`, `1.234,50` ve `١٢٣٤٫٥٠` desteklenir. İade için eksi tutar yerine **İade** türünü seçin. Açıklama yazıp **Kaydet** düğmesine basın.

Yanlış bir manuel kaydı **Raporlar** tablosunda bulun. Yetkiniz varsa **Kaydı iptal et** ile gerekçe girin, ardından doğru kaydı ekleyin. İptalde asıl satır korunur, toplamlardan çıkarılır. Aktarılan satırlar bu işlemle iptal edilemez.

## 6. CSV ve Excel aktarımı

1. **Aktarım ve eşitleme** sayfasında şube ve CSV / Excel kaynağını seçin. Örnek olarak Nova Furniture altında [satış dosyasını](samples/furniture.csv) veya [gider tablosunu](samples/expenses.xlsx) kullanabilirsiniz. İşlem türünü dosyaya göre seçin.
2. CSV için UTF-8 tercih edin. Gerekirse Türkçe için Windows-1254, Arapça için Windows-1256 seçin. XLSX dosyasında ilk ön izlemeden sonra çalışma sayfasını değiştirebilirsiniz.
3. **Doğrula ve ön izle** düğmesine basın. İlk beş satırı ve toplam satır sayısını kontrol edin. Sütunlar yanlış tanındıysa açılır listelerden özgün başlıkları eşleyin. İşlem no ve tarih gereklidir. Basit harekette tutar; ayrıntılı satışta dış kod, adet ve birim fiyat gerekir.
4. Dosyada para birimi sütunu eşlenmişse her satırın kodu kullanılır. Böyle bir sütun yoksa formdaki varsayılan kullanılır. Tarihi `2026-04-05` veya `05.04.2026` biçiminde yazın.
5. Hata varsa satır ve işlem numarası ya da ürün kodunu inceleyin. Değişiklikten sonra yeniden ön izleyin. **Tek hatalı satır bütün aktarımı durdurur.** Hata yoksa **Aktarımı onayla** düğmesine basın; sonucu geçmişte ve raporda doğrulayın.

![Gider dosyasının alan eşlemesi ve onay öncesi ön izlemesi](frontend/public/screens/tr-imports.png)

## 7. REST API ve aktarım geçmişi

**Yönetici veya şirket yöneticisi:** Şubede aktarım kaynağı yoksa gerekli CSV / Excel veya REST API kaynağını etkinleştirin. Eski REST API kaynağı için **Veri kaynağı → Düzenle** yolunu kullanın; aynı sağlayıcı için yeni kaynak açmayın. Desteklenen işlem türlerini işaretleyin. Her seçili tür için şubeye özgü HTTPS URL girin veya tanımlı sunucu ayarını kullanın. Adrese parola, token, sorgu parametresi veya fragment eklemeyin. Kimlik doğrulaması gerekiyorsa [sunucu ayarlarına](INSTALLATION.md#rest-sağlayıcısı) bakın. Kaydedin. Satışlarda ürün eşlemelerini kontrol edin.

**Aktarım ve eşitleme:** Şubeyi, kaynağı ve işlem türünü seçin. **Bağlantıyı test et** veri kaydetmez. Yalnız yerel mock için 5–6 Nisan 2026 aralığını kullanın. **Doğrula ve ön izle** ile kayıtları inceleyip **Şimdi eşitle** düğmesine basın. Aynı kaynaktaki işlem numarası tekrar kabul edilmez. Bağlantı veya tür değişirse ön izlemeyi yenileyin. Otomatik zamanlayıcı yoktur.

**Aktarım geçmişi** ekranında kaynak, dosya veya API tanımı, başlama/bitiş, tür, toplam, başarılı/başarısız sayıları ve başlatan kişi görünür. Tarih burada satış gününü değil aktarım başlangıcını süzer. Başarısız bir doğrulama da geçmişe yazılabilir. Durum ve kullanıcıyla süzüp CSV/XLSX çıktısı alabilirsiniz.

## 8. Kullanıcılar ve denetim

**Kullanıcılar** sayfasında ad/e-posta arayın, yetkinize göre rol, şirket veya şube seçin. **Ayrıntılar** atamayı ve güncelleme zamanını gösterir. Yetkili olduğunuz hesapta adı, rolü, atamayı veya **Etkin** işaretini değiştirip onaylayın. Değişiklik eski oturumu sonlandırır.

**Davet oluştur** ile e-posta, izinli rol ve kuruluşu seçin. Oluşan kodu yalnız alıcısına güvenli bir kanaldan iletin. Uygulama otomatik e-posta göndermez. Şube müdürü yalnız kendi şubesindeki muhasebecileri yönetebilir. **Denetim günlüğü** ekranında kullanıcı, nesne ve tarih üzerinden işlemleri inceleyin. Nesne ve kapsamı süzebilirsiniz.

## 9. Raporlar, para birimi ve çıktı

![Türkçe finansal rapor ve çıktı seçenekleri](frontend/public/screens/tr-reports.png)

**Filtrele** ile seçimlerinizi uygulayın. Not, ürün veya dış kimlik arayabilir, işlem türünü, kullanıcıyı ve sıralamayı seçebilirsiniz. **Sıfırla** varsayılana döner. Birden çok para birimi varsa ayrı bakiye düğmelerinden biriyle o birimin ayrıntılarına geçin. Dili değiştirmek para birimini değiştirmez. Şirketin varsayılanı değiştiğinde eski tutarlar aynı kalır. Kur dönüşümü yoktur.

Net satış, satışlardan iadelerin çıkarılmasıdır. Kayıtlı net bakiye için ayrıca alış ve giderler düşülür. Bu tutar muhasebe kârı değildir. Ürün özeti yalnız ürün ayrıntısı bulunan satışları içerir.

**CSV**, **XLSX** ve **Yazdır** seçili para birimi ve uygulanmış filtrelerdeki tüm sonuçları kapsar; yalnız açık sayfayı almaz. PDF için uygulamadaki **Yazdır** düğmesine basıp tarayıcıda PDF olarak kaydetmeyi seçin. A4 yatay ön izlemeyi kontrol edin. Olay saatleri varsayılan olarak `Asia/Riyadh` bölgesindedir. Saat dilimini sunucu yöneticisi ayarlar; işlem tarihi yalnız gün olarak kalır.

## 10. Sık karşılaşılan durumlar

| Belirti | Yapılacak işlem |
|---|---|
| Şube veya kaynak yok | Atamayı, üst kuruluşun etkinliğini, kaynak türünü ve izinli hareketleri kontrol edin. |
| Tekrarlanan işlem | Aynı kaynağın geçmişini kontrol edin. Aynı işlemi yeni kimlikle tekrar göndermeyin. |
| Eşlenmemiş ürün | Dış kodu ilgili şube ve kaynakta etkin ürüne bağlayın. |
| Satış çakışması | Aynı gün ve para birimindeki özet ve ayrıntıyı birlikte göndermeyin. |
| Geçersiz para birimi / tutar | Desteklenen üç harfli kodu ve en çok iki ondalığı kullanın. Belirsiz binlik ayracı kaldırın. |
| Veri değişti | Dosya, eşleme veya sağlayıcı değişmiş olabilir; yeniden ön izleyin. |
| API yanıt vermiyor | Yerel sağlayıcıyı, tarih aralığını ve bağlantı testini kontrol edin. Üretimde sunucu sorumlusuna başvurun. |
| Büyük çıktı / dosya | Tarih aralığını daraltın veya dosyayı bölün. [Teknik sınırlar](TECHNICAL.md). |
