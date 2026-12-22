# Uygulama incelemesi

İnceleme, başlangıç belgeleri ile güncel denetleyiciler, modeller, SQL betikleri, React ekranları ve testler karşılaştırılarak yapıldı.

| Gözlem | Uygulanan düzenleme |
|---|---|
| Sayfa değişiminde eski şube korunuyor ve ağaç yeniden isteniyordu. | Ana menü kapsamı sıfırlar. Kapsam açık bağlantıda taşınır; ağaç değişiklikten sonra yenilenir. |
| Kullanıcı yönetimi davet ağırlıklıydı. | Ayrı dizin, alt rol sınırı, yeni atama kontrolü ve denetim olayları eklendi. |
| TRY sabit gösteriliyor, ayrıntılı satış aktörü izlenemiyordu. | Hareket bazında para birimi, ayrı özetler ve yeni satışlarda aktarım bağlantısı eklendi. |
| Hem örnek sağlayıcı hem bağlayıcı satışla sınırlıydı. | Kaynak yetenekleri, alan sözleşmesi ve şube bazında dört tür örnek eklendi. |
| Sayfa, çıktı ve geçmiş farklı bilgi düzeyleri sunuyordu. | Aynı filtreli okuma, yerelleştirilmiş çıktı, sayfalama, türü korunmuş Excel ve ayrı yazdırma düzeni kullanılıyor. |

Kalan teknik sınırlar: kuruluş ağacı ve yönetim katalogları kapsam içinde topluca indirilir. Çok büyük kataloglar için ayrı sunucu sayfalaması ve ölçümlü sorgu iyileştirmesi gerekebilir. [Test kanıtları](TEST_REPORT.md) ve [dağıtım notları](SECURITY_REPORT.md).
