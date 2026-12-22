import i18n from "i18next";

// Her satır aynı anahtarın İngilizce, Türkçe ve Arapça karşılıklarını taşır.
const entries = `home|Overview|Genel bakış|نظرة عامة
automatic|Automatic|Otomatik|تلقائي
dateHint|Select date|Tarih seç|اختر التاريخ
accept|Accept invitation|Davet kabulü|قبول الدعوة
latest|Last attempt|Son deneme|آخر محاولة
lastSuccess|Last success|Son başarılı aktarım|آخر نجاح
operations|Operations|İşlemler|العمليات
admin|Administration|Yönetim araçları|أدوات الإدارة
structure|Business structure|Organizasyon|الهيكل التنظيمي
profile|My profile|Profilim|ملفي الشخصي
audit|Audit log|Denetim günlüğü|سجل التدقيق
menu|Toggle navigation|Menüyü aç/kapat|إظهار القائمة أو إخفاؤها
currency|Currency|Para birimi|العملة
currencies|Balances by currency · no conversion|Para birimine göre bakiyeler · dönüşüm yok|الأرصدة حسب العملة · دون تحويل
currencyImport|The currency column takes priority over the selected default.|Dosyadaki para birimi sütunu seçilen varsayılandan önceliklidir.|لعمود العملة في الملف أولوية على العملة الافتراضية المختارة.
currencyHelp|Default for new entries only. Historical amounts keep their currency.|Yalnızca yeni kayıtlar için varsayılandır. Eski tutarların para birimi değişmez.|العملة الافتراضية للقيود الجديدة فقط. تحتفظ المبالغ السابقة بعملتها.
created|Created|Oluşturulma|وقت الإنشاء
updated|Updated|Güncelleme|وقت التعديل
started|Started|Başlangıç|وقت البدء
completed|Completed|Bitiş|وقت الانتهاء
generated|Generated|Rapor zamanı|وقت التقرير
selectBranch|Select a branch|Şube seçin|اختر فرعًا
chooseFile|Choose file|Dosya seç|اختر ملفًا
choose|Select…|Seçin…|اختر…
atomic|An error rejects the entire batch. Preview again after changes.|Tek hata tüm aktarımı durdurur. Değişiklikten sonra yeniden ön izleyin.|أي خطأ يمنع حفظ الدفعة بالكامل. أعد المعاينة بعد التعديل.
badCurrency|Unsupported currency code|Desteklenmeyen para birimi|رمز العملة غير مدعوم
storage|Could not save the batch|Aktarım kaydedilemedi|تعذّر حفظ الدفعة
timeout|Provider timed out|Sağlayıcı zaman aşımına uğradı|انتهت مهلة استجابة المزوّد
inactiveSource|Inactive data source|Veri kaynağı pasif|المصدر غير نشط
providerAuth|Provider rejected authentication|Sağlayıcı kimlik doğrulamayı reddetti|رفض المزوّد المصادقة
badResponse|Invalid provider response|Sağlayıcı yanıtı geçersiz|استجابة المزوّد غير صالحة
mappingExists|This code is already mapped for this source.|Kod bu kaynakta zaten eşlenmiş.|هذا الكود مرتبط مسبقًا في هذا المصدر.
create|Create|Oluşturma|إنشاء
assign|Assignment|Atama|تعيين
roleChange|Role change|Rol değişikliği|تغيير الدور
entity|Object|Nesne|العنصر
action|Action|İşlem|الإجراء
details|Details|Ayrıntılar|التفاصيل
proceed|Apply these changes?|Değişiklikler uygulansın mı?|هل تريد تطبيق التعديلات؟
cancel|Cancel|Vazgeç|إلغاء
security|Access by invitation|Davetle erişim|الوصول بالدعوة
securityBody|Four roles limit who can view, enter and import data. An audit trail records changes and the people behind them.|Dört rol, görüntüleme, kayıt ve aktarım yetkilerini sınırlar. Değişiklikler ve işlemi yapan kişiler denetim günlüğüne yazılır.|تحدد أربعة أدوار صلاحيات العرض والإدخال والاستيراد. يسجّل التدقيق التغييرات ومن نفّذها.
scopeBody|Start at a company, open a business unit and compare its branches. Each report keeps currencies separate.|Şirketten iş birimine inin, şubeleri karşılaştırın. Her raporda para birimleri ayrı tutulur.|ابدأ بالشركة، ثم افتح النشاط وقارن فروعه. يفصل كل تقرير بين العملات.
insight|From daily entries to a clear report|Günlük kayıtlardan anlaşılır raporlara|من القيود اليومية إلى تقارير واضحة
insightBody|Filter by date, source and person. Export the full selection to CSV or XLSX, or print a formatted report.|Tarih, kaynak ve kişiye göre filtreleyin. Tüm sonuçları CSV veya XLSX olarak alın ya da düzenlenmiş raporu yazdırın.|صفِّ حسب التاريخ والمصدر والمنفّذ. صدّر كامل النتائج إلى CSV أو XLSX أو اطبع تقريرًا منسّقًا.
scope|Scope|Kapsam|النطاق
timezone|Time zone|Saat dilimi|المنطقة الزمنية
allCompanies|All companies|Tüm şirketler|جميع الشركات
noTypes|An administrator or company manager must set the REST API URL and transaction types for this source.|Bu kaynak için REST API URL ve işlem türlerini sistem veya şirket yöneticisi ayarlamalıdır.|يجب أن يحدّد مدير النظام أو الشركة عنوان REST API وأنواع العمليات لهذا المصدر.
noImportSource|A manager must enable a CSV / Excel or REST API source for this branch.|Bu şube için bir yönetici CSV / Excel veya REST API kaynağını etkinleştirmelidir.|يلزم أن يفعّل المدير مصدر CSV / Excel أو REST API لهذا الفرع.
apiSettings|REST API · Transaction types and endpoints|REST API · İşlem türleri ve adresleri|REST API · أنواع العمليات وعناوين الاتصال
endpointHelp|Select at least one type. Use a public HTTPS URL without credentials or query parameters. Keep tokens on the server.|En az bir tür seçin. Kimlik bilgisi veya sorgu parametresi içermeyen herkese açık HTTPS URL kullanın. Token sunucuda tutulur.|اختر نوعًا واحدًا على الأقل. استخدم عنوان HTTPS عامًا دون بيانات دخول أو معاملات استعلام. تُحفظ رموز الوصول على الخادم.
serverDefault|Server default|Sunucu ayarı|إعداد الخادم
invalidEndpoint|Check the HTTPS URL for each selected type.|Seçilen her türün HTTPS URL değerini kontrol edin.|تحقق من عنوان HTTPS لكل نوع محدد.
method|Method|Yöntem|الطريقة
EXCEL|Excel|Excel|Excel
CSV|CSV|CSV|CSV
reset|Reset|Sıfırla|إعادة الضبط
lastDays|Last 14 recorded days|Son 14 kayıt günü|آخر 14 يومًا مسجّلًا
unavailable|Unavailable|Bilinmiyor|غير متاح
activity|Activity|Hareketler|النشاط
invited|Invitation ready · valid for 24 hours|Davet hazır · 24 saat geçerli|الدعوة جاهزة · صالحة لمدة 24 ساعة
dashboard|Dashboard|Gösterge paneli|لوحة المعلومات
reports|Reports|Raporlar|التقارير
manage|Management|Yönetim|الإدارة
entry|Manual entry|Manuel kayıt|إدخال يدوي
imports|Import & sync|Aktarım ve eşitleme|الاستيراد والمزامنة
logs|Import history|Aktarım geçmişi|سجل الاستيراد
signIn|Sign in|Giriş yap|تسجيل الدخول
signOut|Sign out|Çıkış yap|تسجيل الخروج
register|Accept invitation|Daveti kabul et|قبول الدعوة
intro|Central business management|Merkezi işletme yönetimi|الإدارة المركزية للأعمال
headline|Every branch in one view.|Tüm şubeler tek ekranda.|كل فروعك في شاشة واحدة.
sub|Bring spreadsheets, sales systems and daily entries together. Compare your branches without rebuilding a report every morning.|Tabloları, satış sistemlerini ve günlük kayıtları bir araya getirin. Her sabah yeniden rapor hazırlamadan şubeleri karşılaştırın.|اجمع جداول البيانات وأنظمة البيع والقيود اليومية، وقارن بين فروعك دون إعداد تقرير جديد كل صباح.
how|How it works|Nasıl çalışır?|كيف يعمل؟
connect|Connect your sources|Kaynakları bağlayın|اربط مصادر البيانات
connectBody|Choose manual entry, CSV, Excel or a configured REST endpoint for each branch.|Her şube için manuel kayıt, CSV, Excel veya yapılandırılmış REST hizmeti seçin.|اختر لكل فرع الإدخال اليدوي أو CSV أو Excel أو واجهة REST المهيأة.
check|Check before saving|Kaydetmeden doğrulayın|راجع قبل الحفظ
checkBody|Match columns and products, preview rows and resolve duplicates before importing.|Sütunları ve ürünleri eşleştirin, satırları inceleyin ve tekrarları giderin.|طابق الأعمدة والمنتجات وراجع الصفوف وعالج التكرار قبل الاستيراد.
compare|Compare performance|Performansı karşılaştırın|قارن الأداء
compareBody|Follow sales and expenses by company, business unit or branch with role-based access.|Rolünüze göre şirket, iş birimi veya şube bazında satış ve giderleri izleyin.|تابع المبيعات والمصروفات حسب الشركة أو النشاط أو الفرع ضمن صلاحياتك.
preview|Dashboard preview|Panel ön izlemesi|معاينة لوحة المعلومات
language|Language|Dil|اللغة
email|Email|E-posta|البريد الإلكتروني
password|Password|Parola|كلمة المرور
passwordHelp|Use at least 12 characters.|En az 12 karakter kullanın.|استخدم 12 حرفًا على الأقل.
token|Private invitation code|Özel davet kodu|رمز الدعوة الخاص
help|Ask your administrator for a personal invitation. Codes expire within 24 hours.|Yöneticinizden kişisel davet isteyin. Kodlar 24 saat içinde sona erer.|اطلب دعوة شخصية من المسؤول. تنتهي صلاحية الرمز خلال 24 ساعة.
name|Name|Ad|الاسم
loading|Loading…|Yükleniyor…|جارٍ التحميل…
empty|No matching records|Eşleşen kayıt yok|لا توجد سجلات مطابقة
invalid|Check your input, file or invitation.|Bilgileri, dosyayı veya daveti kontrol edin.|تحقق من المدخلات أو الملف أو الدعوة.
denied|Access denied|Erişim reddedildi|الوصول غير مسموح
expired|Sign in again|Tekrar giriş yapın|سجّل الدخول مجددًا
wrong|Incorrect email or password|E-posta veya parola hatalı|البريد أو كلمة المرور غير صحيحة
conflict|This record already exists or has changed. Refresh before retrying.|Kayıt zaten var veya değişti. Yenileyip tekrar deneyin.|السجل موجود مسبقًا أو تغيّر. حدّث الصفحة قبل المحاولة مجددًا.
limit|Try again in a minute|Bir dakika sonra tekrar deneyin|أعد المحاولة بعد دقيقة
offline|Service unavailable. Try again.|Hizmete ulaşılamıyor. Tekrar deneyin.|الخدمة غير متاحة. حاول مجددًا.
large|Reduce the date range or file size.|Tarih aralığını veya dosya boyutunu azaltın.|قلّل الفترة أو حجم الملف.
ADMIN|Administrator|Yönetici|مسؤول النظام
COMPANY_MANAGER|Company manager|Şirket yöneticisi|مدير الشركة
BRANCH_MANAGER|Branch manager|Şube müdürü|مدير الفرع
ACCOUNTANT|Accountant|Muhasebeci|محاسب
company|Company|Şirket|الشركة
unit|Business unit|İş birimi|النشاط
branch|Branch|Şube|الفرع
all|All|Tümü|الكل
filter|Apply filters|Filtrele|تطبيق الفلاتر
from|From|Başlangıç|من
to|To|Bitiş|إلى
type|Type|Tür|النوع
source|Data source|Veri kaynağı|مصدر البيانات
search|Search|Ara|بحث
sort|Sort|Sırala|الترتيب
newest|Newest|En yeni|الأحدث
oldest|Oldest|En eski|الأقدم
amount|Amount|Tutar|المبلغ
SALE|Sales|Satış|المبيعات
PURCHASE|Purchases|Alış|المشتريات
EXPENSE|Expenses|Gider|المصروفات
RETURN|Returns|İade|المرتجعات
netSales|Net sales|Net satış|صافي المبيعات
balance|Recorded net balance|Kayıtlı net bakiye|صافي الرصيد المسجّل
trend|Daily sales|Günlük satış|المبيعات اليومية
recent|Recent entries|Son kayıtlar|أحدث القيود
product|Product sales|Ürün satışları|مبيعات المنتجات
products|Products|Ürünler|المنتجات
date|Date|Tarih|التاريخ
notes|Notes|Notlar|ملاحظات
quantity|Quantity|Adet|الكمية
price|Unit price|Birim fiyat|سعر الوحدة
code|External product code|Harici ürün kodu|كود المنتج الخارجي
id|Transaction ID|İşlem no|معرّف العملية
print|Print|Yazdır|طباعة
back|Previous|Önceki|السابق
next|Next|Sonraki|التالي
save|Save|Kaydet|حفظ
saved|Saved|Kaydedildi|تم الحفظ
void|Void entry|Kaydı iptal et|إلغاء القيد
reason|Reason for cancellation|İptal gerekçesi|سبب الإلغاء
active|Active|Etkin|نشط
inactive|Inactive|Pasif|غير نشط
city|City|Şehir|المدينة
address|Address|Adres|العنوان
sector|Sector|Sektör|القطاع
description|Description|Açıklama|الوصف
category|Category|Kategori|الفئة
productCode|Product code|Ürün kodu|كود المنتج
mapping|Product mapping|Ürün eşleme|ربط المنتجات
users|Users|Kullanıcılar|المستخدمون
role|Role|Rol|الدور
invite|Create invitation|Davet oluştur|إنشاء دعوة
new|New|Yeni|جديد
edit|Edit|Düzenle|تعديل
MANUAL|Manual|Manuel|يدوي
FILE|CSV / Excel|CSV / Excel|CSV / Excel
API|REST API|REST API|REST API
file|File|Dosya|الملف
encoding|Encoding|Kodlama|الترميز
sheet|Worksheet|Çalışma sayfası|ورقة العمل
test|Test connection|Bağlantıyı test et|اختبار الاتصال
inspect|Validate & preview|Doğrula ve ön izle|تحقق وعاين
confirm|Confirm import|Aktarımı onayla|تأكيد الاستيراد
sync|Sync now|Şimdi eşitle|المزامنة الآن
columns|Check required columns and mappings|Gerekli sütun ve eşlemeleri kontrol edin|تحقق من الأعمدة المطلوبة والربط
duplicate|Duplicate transaction|Tekrarlanan işlem|عملية مكررة
unknown|Unmapped product|Eşlenmemiş ürün|منتج غير مربوط
overlap|Overlapping sales on this day|Aynı gün için satış çakışması|تداخل مبيعات في اليوم نفسه
changed|Data changed. Preview again.|Veriler değişti. Yeniden inceleyin.|تغيرت البيانات. أعد المعاينة.
row|Row|Satır|الصف
total|Total|Toplam|الإجمالي
success|Successful|Başarılı|ناجح
failed|Failed|Başarısız|فشل
status|Status|Durum|الحالة
actor|Initiated by|Başlatan|بواسطة
SUCCESS|Successful|Başarılı|ناجح
FAILED|Failed|Başarısız|فشل
RUNNING|Running|Sürüyor|قيد التنفيذ
PARTIAL_SUCCESS|Partial|Kısmi|جزئي
retry|Retry|Yeniden dene|إعادة المحاولة
instructions|A unique transaction ID and date are required. Map amount or, for detailed sales, code, quantity and unit price.|İşlem no ve tarih zorunludur. Tutarı veya ayrıntılı satışta kod, adet ve birim fiyatı eşleyin.|يلزم معرّف فريد وتاريخ. اربط المبلغ أو، للمبيعات المفصلة، الكود والكمية وسعر الوحدة.`
  .split("\n")
  .map((x) => x.split("|"));
const languages = ["en", "tr", "ar"];
const locale =
  localStorage.getItem("cbm.lang") ?? navigator.language.slice(0, 2);
export const lang = languages.includes(locale) ? locale : "en";
document.documentElement.lang = lang;
document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
void i18n.init({
  lng: lang,
  fallbackLng: "en",
  resources: Object.fromEntries(
    languages.map((l, i) => [
      l,
      { translation: Object.fromEntries(entries.map((r) => [r[0], r[i + 1]])) },
    ]),
  ),
});
export const t = (key: string) => i18n.t(key);
const amount = new Intl.NumberFormat(lang, {
  numberingSystem: "latn",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const money = (n: number, currency: string) =>
  amount.format(n) + "\u00a0" + currency;
export const num = (n: number) => n.toLocaleString(lang);
export const date = (day: string) =>
  new Date(day).toLocaleDateString(lang, {
    calendar: "gregory",
    timeZone: "Asia/Riyadh",
  });
function displayFormats(timeZone: string) {
  return {
    day: new Intl.DateTimeFormat("sv-SE", { timeZone }),
    time: new Intl.DateTimeFormat(lang, { timeZone, timeStyle: "medium" }),
    full: new Intl.DateTimeFormat(lang, {
      timeZone,
      calendar: "gregory",
      dateStyle: "short",
      timeStyle: "medium",
    }),
  };
}
let zone = "Asia/Riyadh";
let formats = displayFormats(zone);
export function setZone(value: string) {
  if (value === zone) return;
  zone = value;
  formats = displayFormats(zone);
}
export const stamp = (day: string) => formats.full.format(new Date(day));
export function creationStamp(day: string, created: string) {
  const instant = new Date(created);
  return formats.day.format(instant) === day
    ? formats.time.format(instant)
    : formats.full.format(instant);
}
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Riyadh" }).format(
    new Date(),
  );
