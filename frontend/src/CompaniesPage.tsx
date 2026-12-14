import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  ApiError,
  createBusinessUnit,
  getBusinessUnits,
  getCompanies,
  getManagedBranches,
  saveCompany,
  saveManagedBranch,
  signOut,
} from "./api";
import type {
  Account,
  BusinessUnitInput,
  Company,
  ManagedBranch,
} from "./api";

type SessionEnd = (notice?: string) => void;

function handleApiError(
  error: unknown,
  onSessionEnd: SessionEnd,
  setError: (message: string) => void,
) {
  const message =
    error instanceof Error ? error.message : "İşlem tamamlanamadı.";

  // عند انتهاء الجلسة نطلب من App إظهار شاشة تسجيل الدخول مرة ثانية.
  if (error instanceof ApiError && error.status === 401) {
    onSessionEnd(message);
    return;
  }

  // بقية الأخطاء تظهر في مكان الطلب داخل الصفحة.
  setError(message);
}

function useApiList<T>(
  load: (signal: AbortSignal) => Promise<T[]>,
  onSessionEnd: SessionEnd,
) {
  // نستخدم نفس طريقة التحميل للقائمتين، الشركات والأنشطة.
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadList() {
      try {
        const result = await load(controller.signal);

        // قد يغيّر المستخدم الشركة قبل وصول الرد.
        // نفحص الإلغاء قبل استخدام نتيجة الطلب.
        if (!controller.signal.aborted) {
          setItems(result);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          handleApiError(requestError, onSessionEnd, setError);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadList();

    // React ينفّذ التنظيف عند إغلاق القسم أو تبديل الشركة.
    return () => controller.abort();
  }, [load, onSessionEnd]);

  return { items, setItems, loading, error };
}

type DetailsFormProps = {
  title: string;
  company?: Company | undefined;
  withSector?: boolean;
  onSave: (input: BusinessUnitInput) => Promise<void>;
  onSessionEnd: SessionEnd;
};

function DetailsForm({
  title,
  company,
  withSector = false,
  onSave,
  onSessionEnd,
}: DetailsFormProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // نقرأ قيم الحقول مرة واحدة عند الضغط على زر الحفظ.
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = String(fields.get("name") ?? "").trim();
    const description = String(fields.get("description") ?? "").trim();
    const sector = String(fields.get("sector") ?? "").trim();

    // required في HTML يتحقق من وجود قيمة. trim يكشف إدخال المسافات فقط.
    if (!name) {
      setError("Ad alanı zorunludur.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      // الصفحة تحدد ما إذا كان الحفظ لشركة جديدة أو تعديل شركة أو إضافة نشاط.
      await onSave({ name, description: description || null, sector });

      // نفرّغ نموذج الإضافة بعد نجاح الطلب. عند فشل الطلب تبقى المدخلات.
      form.reset();
    } catch (requestError) {
      handleApiError(requestError, onSessionEnd, setError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="companies-card">
      <h2>{title}</h2>

      <form onSubmit={handleSubmit}>
        <fieldset disabled={saving}>
          <label>
            Ad
            <input
              name="name"
              required
              maxLength={withSector ? undefined : 150}
              defaultValue={company?.name ?? ""}
            />
          </label>

          {withSector && (
            <label>
              Sektör
              <input name="sector" />
            </label>
          )}

          <label>
            Açıklama
            <textarea
              name="description"
              rows={3}
              defaultValue={company?.description ?? ""}
            />
          </label>

          <button type="submit">
            {saving ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </fieldset>
      </form>

      {error && <p role="alert">{error}</p>}
    </section>
  );
}

// ==========================================
// قائمة الفروع ونموذج الإضافة والتعديل
// ==========================================

function BranchesSection({
  companyId,
  businessUnitId,
  businessUnitName,
  onSessionEnd,
}: {
  companyId: number;
  businessUnitId: number;
  businessUnitName: string;
  onSessionEnd: SessionEnd;
}) {
  // نربط طلب القراءة بالشركة والنشاط المعروضين.
  // نستخدم طريقة التحميل الموجودة من اليوم السابع.
  const loadBranches = useCallback(
    (signal: AbortSignal) =>
      getManagedBranches(companyId, businessUnitId, signal),
    [companyId, businessUnitId],
  );

  const {
    items: branches,
    setItems: setBranches,
    loading,
    error,
  } = useApiList(loadBranches, onSessionEnd);

  // عند اختيار فرع للتعديل نحفظ سجله حتى نعبئ النموذج بقيمه الحالية.
  // عند الإضافة تكون قيمة الفرع المختار فارغة.
  const [editingBranch, setEditingBranch] = useState<ManagedBranch | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  function chooseBranch(branch: ManagedBranch | null) {
    setEditingBranch(branch);
    setFormError("");
  }

  // ==========================================
  // قراءة النموذج وإرسال بيانات الفرع
  // ==========================================

  async function handleBranchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = String(fields.get("name") ?? "").trim();
    const city = String(fields.get("city") ?? "").trim();
    const address = String(fields.get("address") ?? "").trim();

    // نتحقق من الاسم بعد إزالة المسافات حتى نرفض الإدخال الفارغ.
    if (!name) {
      setFormError("Şube adı zorunludur.");
      return;
    }

    // نأخذ رقم الفرع قبل انتظار الخادم حتى نعرف أي سجل نحدّث عند وصول الرد.
    const branchId = editingBranch?.branchId;
    setSaving(true);
    setFormError("");

    try {
      const saved = await saveManagedBranch(
        companyId,
        businessUnitId,
        {
          name,
          city: city || null,
          address: address || null,
          isActive: fields.has("isActive"),
        },
        branchId,
      );

      // نستخدم السجل المعاد من الخادم لأنه يحمل القيم التي حُفظت فعليًا.
      // إما نضيفه للقائمة أو نستبدل الفرع الذي يحمل الرقم نفسه.
      setBranches((current) =>
        branchId === undefined
          ? [...current, saved]
          : current.map((branch) =>
              branch.branchId === saved.branchId ? saved : branch,
            ),
      );

      // بعد نجاح العملية نعيد النموذج إلى وضع إضافة فرع.
      form.reset();
      chooseBranch(null);
    } catch (requestError) {
      // تظهر رسالة الخطأ وتبقى القيم في النموذج حتى يمكن تصحيحها.
      handleApiError(requestError, onSessionEnd, setFormError);
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // عرض الفروع وحقول النموذج
  // ==========================================

  return (
    <div className="companies-grid">
      <section className="companies-card">
        <h2>{businessUnitName} — Şubeler</h2>

        {loading && <p role="status">Şubeler yükleniyor…</p>}
        {error && <p role="alert">{error}</p>}

        {!loading && !error && (
          branches.length === 0 ? (
            <p>Bu iş biriminde henüz şube yok.</p>
          ) : (
            <ul>
              {branches.map((branch) => (
                <li key={branch.branchId}>
                  <strong>{branch.name}</strong>
                  {branch.city && <span> · {branch.city}</span>}
                  <span> · {branch.isActive ? "Aktif" : "Pasif"}</span>

                  {branch.address && <p>{branch.address}</p>}

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => chooseBranch(branch)}
                  >
                    Düzenle
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
      </section>

      {!loading && !error && (
        <section className="companies-card">
          <h2>{editingBranch ? "Şubeyi Düzenle" : "Şube Ekle"}</h2>

          {/* تغيير المفتاح يعيد تعبئة النموذج عند اختيار فرع مختلف. */}
          <form
            key={editingBranch?.branchId ?? "new-branch"}
            onSubmit={handleBranchSubmit}
          >
            <fieldset disabled={saving}>
              <label>
                Şube adı
                <input
                  name="name"
                  required
                  defaultValue={editingBranch?.name ?? ""}
                />
              </label>

              <label>
                Şehir
                <input name="city" defaultValue={editingBranch?.city ?? ""} />
              </label>

              <label>
                Adres
                <textarea
                  name="address"
                  rows={3}
                  defaultValue={editingBranch?.address ?? ""}
                />
              </label>

              <label className="branch-active-field">
                <input
                  name="isActive"
                  type="checkbox"
                  defaultChecked={editingBranch?.isActive ?? true}
                />
                Şube aktif
              </label>

              <button type="submit">
                {saving ? "Kaydediliyor…" : "Kaydet"}
              </button>

              {editingBranch && (
                <button type="button" onClick={() => chooseBranch(null)}>
                  Vazgeç
                </button>
              )}
            </fieldset>
          </form>

          {formError && <p role="alert">{formError}</p>}
        </section>
      )}
    </div>
  );
}

// ==========================================
// اختيار النشاط وعرض فروعه
// ==========================================

function BusinessUnitsSection({
  company,
  onSessionEnd,
}: {
  company: Company;
  onSessionEnd: SessionEnd;
}) {
  const companyId = company.companyId;

  const loadUnits = useCallback(
    (signal: AbortSignal) => getBusinessUnits(companyId, signal),
    [companyId],
  );

  const {
    items: units,
    setItems: setUnits,
    loading,
    error,
  } = useApiList(loadUnits, onSessionEnd);

  // نعرض فروع أول نشاط عند اكتمال التحميل.
  // إذا اختار المستخدم نشاطًا آخر نعرض فروع اختياره.
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);
  const selectedUnit =
    units.find((unit) => unit.businessUnitId === selectedUnitId) ?? units[0];

  return (
    <>
      <div className="companies-grid">
        <section className="companies-card">
          <h2>{company.name} — İş Birimleri</h2>

          {loading && <p role="status">İş birimleri yükleniyor…</p>}
          {error && <p role="alert">{error}</p>}

          {!loading && !error && (
            units.length === 0 ? (
              <p>Bu şirkette henüz iş birimi yok.</p>
            ) : (
              <ul>
                {units.map((unit) => (
                  <li key={unit.businessUnitId}>
                    <strong>{unit.name}</strong>
                    {unit.sector && <span> · {unit.sector}</span>}
                    {unit.description && <p>{unit.description}</p>}

                    <button
                      type="button"
                      aria-pressed={
                        selectedUnit?.businessUnitId === unit.businessUnitId
                      }
                      onClick={() => setSelectedUnitId(unit.businessUnitId)}
                    >
                      Şubeler
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}
        </section>

        {!loading && !error && (
          <DetailsForm
            title="İş Birimi Ekle"
            withSector
            onSessionEnd={onSessionEnd}
            onSave={async (input) => {
              const created = await createBusinessUnit(companyId, input);
              setUnits((current) => [...current, created]);

              // نفتح النشاط الجديد مباشرة حتى يمكن إضافة أول فرع له.
              setSelectedUnitId(created.businessUnitId);
            }}
          />
        )}
      </div>

      {!loading && !error && selectedUnit && (
        <BranchesSection
          // رقم النشاط هو مفتاح القسم. عند تغييره تتجه القراءة إلى النشاط الجديد.
          key={selectedUnit.businessUnitId}
          companyId={companyId}
          businessUnitId={selectedUnit.businessUnitId}
          businessUnitName={selectedUnit.name}
          onSessionEnd={onSessionEnd}
        />
      )}
    </>
  );
}

export function CompaniesPage({
  account,
  onSessionEnd,
}: {
  account: Account;
  onSessionEnd: SessionEnd;
}) {
  const {
    items: companies,
    setItems: setCompanies,
    loading,
    error,
  } = useApiList(getCompanies, onSessionEnd);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  // نعرض أول شركة بعد التحميل، ثم نتبع اختيار المستخدم من القائمة.
  const selectedCompany =
    companies.find((company) => company.companyId === selectedId) ??
    companies[0];

  const companyToEdit = editing ? selectedCompany : undefined;
  const isAdmin = account.role === "ADMIN";

  async function handleSignOut() {
    setSigningOut(true);
    setLogoutError("");

    try {
      // نطلب إنهاء الجلسة من الباك إند، ثم نعيد App إلى شاشة الدخول.
      await signOut();
      onSessionEnd();
    } catch (requestError) {
      handleApiError(requestError, onSessionEnd, setLogoutError);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <main className="companies-page" lang="tr">
      <header className="companies-header">
        <div>
          <h1>Şirketler ve İş Birimleri</h1>
          <p>{account.name}</p>
        </div>

        <button type="button" disabled={signingOut} onClick={handleSignOut}>
          {signingOut ? "Çıkış yapılıyor…" : "Çıkış Yap"}
        </button>
      </header>

      {logoutError && <p role="alert">{logoutError}</p>}
      {loading && <p role="status">Şirketler yükleniyor…</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && (
        <>
          <div className="companies-grid">
            <section className="companies-card">
              <h2>Şirketler</h2>

              {selectedCompany ? (
                <>
                  <label>
                    Şirket seç
                    <select
                      value={selectedCompany.companyId}
                      onChange={(event) => {
                        // نغيّر الشركة ونغلق وضع تعديل الشركة السابقة.
                        setSelectedId(Number(event.target.value));
                        setEditing(false);
                      }}
                    >
                      {companies.map((company) => (
                        <option key={company.companyId} value={company.companyId}>
                          {company.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  {selectedCompany.description && (
                    <p>{selectedCompany.description}</p>
                  )}

                  {isAdmin && (
                    <button type="button" onClick={() => setEditing(!editing)}>
                      {editing ? "Yeni Şirket Ekle" : "Seçili Şirketi Düzenle"}
                    </button>
                  )}
                </>
              ) : (
                <p>Henüz şirket yok.</p>
              )}
            </section>

            {isAdmin && (
              <DetailsForm
                // ننشئ النموذج بقيم جديدة عند الانتقال بين الإضافة والتعديل.
                key={companyToEdit?.companyId ?? "new-company"}
                title={companyToEdit ? "Şirketi Düzenle" : "Şirket Ekle"}
                company={companyToEdit}
                onSessionEnd={onSessionEnd}
                onSave={async ({ name, description }) => {
                  const saved = await saveCompany(
                    { name, description },
                    companyToEdit?.companyId,
                  );

                  // نحدّث الشركة حسب معرّفها لو كانت موجودة،
                  // أو نضيفها إلى القائمة لو أنشأها الباك إند الآن.
                  setCompanies((current) =>
                    current.some((company) => company.companyId === saved.companyId)
                      ? current.map((company) =>
                          company.companyId === saved.companyId ? saved : company,
                        )
                      : [...current, saved],
                  );

                  setSelectedId(saved.companyId);
                  setEditing(false);
                }}
              />
            )}
          </div>

          {selectedCompany && (
            <BusinessUnitsSection
              // عند تغيير الشركة، تبدأ قائمة جديدة تابعة لرقم الشركة المختارة.
              key={selectedCompany.companyId}
              company={selectedCompany}
              onSessionEnd={onSessionEnd}
            />
          )}
        </>
      )}
    </main>
  );
}