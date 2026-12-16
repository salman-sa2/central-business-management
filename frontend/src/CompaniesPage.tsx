import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  ApiError,
  createBranchUser,
  createBusinessUnit,
  getBranchUsers,
  getBusinessUnits,
  getCompanies,
  getManagedBranches,
  saveCompany,
  saveManagedBranch,
  signOut,
  updateBranchUser,
} from "./api";
import type {
  Account,
  BranchUserUpdateInput,
  BusinessUnitInput,
  Company,
  ManagedBranch,
  ManagedBranchUser,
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
// شاشة إدارة حسابات الفرع المختار
// ==========================================

function BranchUsersSection({
  companyId,
  businessUnitId,
  branch,
  onSessionEnd,
}: {
  companyId: number;
  businessUnitId: number;
  branch: ManagedBranch;
  onSessionEnd: SessionEnd;
}) {
  const branchId = branch.branchId;

  // نجلب مستخدمي الفرع الحالي باستخدام دالة التحميل من اليوم السابع.
  // ترتبط القراءة بالفرع المختار حتى تعرض الشاشة حساباته وحده.
  const loadUsers = useCallback(
    (signal: AbortSignal) =>
      getBranchUsers(companyId, businessUnitId, branchId, signal),
    [companyId, businessUnitId, branchId],
  );

  const {
    items: users,
    setItems: setUsers,
    loading,
    error,
  } = useApiList(loadUsers, onSessionEnd);

  const [editingUser, setEditingUser] = useState<ManagedBranchUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  function chooseUser(user: ManagedBranchUser | null) {
    // اختيار حساب يفتح وضع التعديل. إلغاء الاختيار يفتح نموذج الإضافة.
    setEditingUser(user);
    setFormError("");
  }

  // ==========================================
  // قراءة بيانات النموذج وحفظ الحساب
  // ==========================================

  async function handleUserSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = String(fields.get("name") ?? "").trim();
    const role = fields.get("role");

    // نتحقق من الاسم بعد إزالة المسافات، ومن الدور قبل بناء الطلب.
    if (!name) {
      setFormError("Ad soyad zorunludur.");
      return;
    }

    if (role !== "BRANCH_MANAGER" && role !== "ACCOUNTANT") {
      setFormError("Geçerli bir rol seçin.");
      return;
    }

    const input: BranchUserUpdateInput = {
      name,
      role,
      isActive: fields.has("isActive"),
    };

    const userId = editingUser?.userId;
    setSaving(true);
    setFormError("");

    try {
      // نقرأ البريد وكلمة المرور من النموذج عند الإنشاء.
      // نص كلمة المرور يُرسل كما كتبه المستخدم حتى يستطيع الدخول بالقيمة نفسها.
      const saved = userId === undefined
        ? await createBranchUser(companyId, businessUnitId, branchId, {
            ...input,
            email: String(fields.get("email") ?? "").trim(),
            password: String(fields.get("password") ?? ""),
          })
        : await updateBranchUser(companyId, businessUnitId, branchId, userId, input);

      // نضيف الحساب الجديد أو نستبدل السجل المعدّل حسب رقمه.
      setUsers((current) =>
        userId === undefined
          ? [...current, saved]
          : current.map((user) => user.userId === saved.userId ? saved : user),
      );

      form.reset();
      chooseUser(null);
    } catch (requestError) {
      // تبقى البيانات في النموذج إذا احتاج المستخدم إلى تصحيح حقل وإعادة المحاولة.
      handleApiError(requestError, onSessionEnd, setFormError);
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // عرض الحسابات ونموذج الإضافة والتعديل
  // ==========================================

  return (
    <section className="branch-users-section">
      <div className="companies-grid">
        <section className="companies-card">
          <h2>{branch.name} — Kullanıcılar</h2>

          {loading && <p role="status">Kullanıcılar yükleniyor…</p>}
          {error && <p role="alert">{error}</p>}

          {!loading && !error && (
            users.length === 0 ? (
              <p>Bu şubede henüz kullanıcı yok.</p>
            ) : (
              <ul>
                {users.map((user) => (
                  <li key={user.userId}>
                    <strong>{user.name}</strong>
                    <p>{user.email}</p>
                    <p>
                      {user.role === "BRANCH_MANAGER" ? "Şube Müdürü" : "Muhasebeci"}
                      {" · "}
                      {user.isActive ? "Aktif" : "Pasif"}
                    </p>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => chooseUser(user)}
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
            <h2>{editingUser ? "Kullanıcıyı Düzenle" : "Kullanıcı Ekle"}</h2>

            {/* تغيير مفتاح النموذج يحمّله بقيم الحساب المختار أو يفتحه فارغًا. */}
            <form
              key={editingUser?.userId ?? "new-branch-user"}
              onSubmit={handleUserSubmit}
            >
              <fieldset disabled={saving}>
                <label>
                  Ad Soyad
                  <input
                    name="name"
                    required
                    defaultValue={editingUser?.name ?? ""}
                  />
                </label>

                {editingUser ? (
                  <p>{editingUser.email}</p>
                ) : (
                  <>
                    <label>
                      E-posta
                      <input name="email" type="email" required maxLength={255} />
                    </label>

                    <label>
                      Parola
                      <input
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        required
                        maxLength={256}
                      />
                    </label>
                  </>
                )}

                <label>
                  Rol
                  <select
                    name="role"
                    defaultValue={editingUser?.role ?? "ACCOUNTANT"}
                  >
                    <option value="ACCOUNTANT">Muhasebeci</option>
                    <option value="BRANCH_MANAGER">Şube Müdürü</option>
                  </select>
                </label>

                <label className="branch-active-field">
                  <input
                    name="isActive"
                    type="checkbox"
                    defaultChecked={editingUser?.isActive ?? true}
                  />
                  Hesap aktif
                </label>

                <button type="submit">
                  {saving ? "Kaydediliyor…" : "Kaydet"}
                </button>

                {editingUser && (
                  <button type="button" onClick={() => chooseUser(null)}>
                    Vazgeç
                  </button>
                )}
              </fieldset>
            </form>

            {formError && <p role="alert">{formError}</p>}
          </section>
        )}
      </div>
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

  // ==========================================
  // الفرع المفتوح لإدارة حساباته
  // ==========================================

  // نحفظ الرقم ونقرأ بيانات الفرع من القائمة الحالية.
  // إذا تغيّر اسم الفرع، يظهر الاسم الجديد في عنوان شاشة المستخدمين.
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);

  const selectedBranch = branches.find(
    (branch) => branch.branchId === selectedBranchId,
  );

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
                  
                  {/* اختيار الفرع الذي نريد عرض حساباته وإدارتها. */}
                  <button
                    type="button"
                    aria-pressed={selectedBranchId === branch.branchId}
                    onClick={() => setSelectedBranchId(branch.branchId)}
                  >
                    Kullanıcılar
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

      {/* يبدأ قسم جديد عند تغيير الفرع حتى يحمّل حسابات الفرع المختار. */}
      {selectedBranch && (
        <BranchUsersSection
          key={selectedBranch.branchId}
          companyId={companyId}
          businessUnitId={businessUnitId}
          branch={selectedBranch}
          onSessionEnd={onSessionEnd}
        />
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