# Roller ve yetkiler

Kapsam, oturumdaki kullanıcının güncel şirket ve şube atamasından hesaplanır. Kullanıcı arayüzünde bir bağlantının gizlenmesi tek başına yetkilendirme değildir. [Sunucu kapsamı](backend/Security/Access.cs) ve [kullanıcı denetleyicisi](backend/Controllers/AccountsController.cs) her istekte izinleri uygular.

| İşlem | Sistem yöneticisi | Şirket yöneticisi | Şube müdürü | Muhasebeci |
|---|---|---|---|---|
| Rol | `ADMIN` | `COMPANY_MANAGER` | `BRANCH_MANAGER` | `ACCOUNTANT` |
| Genel görünüm | Tüm şirketler | Kendi şirketi | Atanmış şube | Atanmış şube |
| Finansal rapor, çıktı, manuel kayıt | Tümü | Şirketi | Şubesi | Şubesi |
| Manuel kayıt iptali | Kapsamdaki kayıt | Şirketindeki kayıt | Şubesindeki kayıt | Yalnız kendi kaydı |
| CSV / Excel, REST API bağlantı testi, eşitleme ve aktarım geçmişi | Tümü | Şirketi | Şubesi | Şubesi |
| Şirket ve varsayılan para birimi değişikliği | Var | Yok | Yok | Yok |
| İş birimi, şube, ürün, kaynak ve eşleme | Tümü | Şirketi | Yok | Yok |
| Kullanıcı dizini | Tüm kullanıcılar | Kendi şirketindeki şube müdürleri ve muhasebeciler | Kendi şubesindeki muhasebeciler | Yok |
| Davet ve hesap düzenleme | Yönetici dışındaki roller | Şube müdürü ve muhasebeci | Yalnız kendi şubesine muhasebeci | Yok |
| Denetim günlüğü | Tümü | Kendi şirketi | Kendi şubesi | Yok |
| Profil | Kendi hesabı | Kendi hesabı | Kendi hesabı | Kendi hesabı |

## Özel durumlar

- Şube müdürü ve muhasebeci yalnız atanmış şubedeki etkin kaynakları kullanır. Kaynak adresi, işlem türleri ve ürün eşlemelerini yalnız `ADMIN` veya ilgili `COMPANY_MANAGER` düzenler. Aktarım izni başka birinin manuel kaydını iptal etme, hesap yönetimi veya denetim günlüğü yetkisi vermez.

- Yönetici kendini veya başka bir `ADMIN` hesabını bu dizinden değiştiremez. `ADMIN` daveti oluşturulamaz. Şirket yöneticisine şube atanmaz. Diğer iki rolün şubesi atanmış şirkete ait olmalıdır.
- Düzenlemede hem mevcut hesabın görünürlüğü hem hedef atamanın uygunluğu denetlenir. İzinli şubeler arasında atama değişikliği eski oturumu geçersiz kılar. Eski raporlar işlemin yapıldığı şubede kalır.
- Şirket yöneticisi şirketini görebilir, fakat şirket adını veya varsayılan para birimini değiştiremez. Şirket, iş birimi veya şube kapatıldığında o kapsamda yeni finansal işlem yapılamaz. Üst yöneticiler geçmişi inceleyebilir.
- Kişi filtresi yalnız görünür hareketlerin aktörlerini listeler. Bu izin kullanıcı dizinine, e-posta listesine ya da başka şubelerin hareketlerine erişim sağlamaz.
- Davet kodu e-posta, rol ve atamayı içerir; kayıt ekranı rol seçtirmez. Kod 24 saat geçerlidir. Kabulde davet edenin yetkisi yeniden kontrol edilir. Mevcut e-posta için ikinci hesap açılamaz. Bekleyen kodlar ayrı tabloda saklanmaz; durum için davet ve kabul olayları incelenebilir, ancak bir bekleyen davet listesi yoktur.
