export type Account = {
    name: string;
    role: string;
    branchId: number | null;
};

export type Branch = {
    name: string;
    isActive: boolean;
};

export const recordLabels = {
    SALE: "Satış",
    PURCHASE: "Alış",
    EXPENSE: "Gider",
    RETURN: "İade",
} as const;

export type RecordType = keyof typeof recordLabels;

export type RecordInput = {
    recordType: RecordType;
    recordDate: string;
    amount: number;
    notes: string | null;
};

export type FinancialRecord = RecordInput & {
    financialRecordId: number;
    branchId: number;
};

export class ApiError extends Error {
    readonly status: number;

    constructor(status: number) {
        const messages: Record<number, string> = {
            400: "Girilen bilgileri kontrol edin.",
            401: "Oturumunuz sona erdi. Tekrar giriş yapın.",
            403: "Bu şubeye erişim izniniz yok.",
            409: "Şubenin ve manuel veri kaynağının etkinliğini kontrol edin.",
        };

        super(messages[status] ?? `İşlem tamamlanamadı (HTTP ${status}).`);
        this.status = status;
    }
}

async function request(path: string, options: RequestInit = {}) {
    // المتصفح يرسل كوكي الجلسة مع الطلبات من نفس عنوان الواجهة.
    const response = await fetch(path, {
        ...options,
        credentials: "same-origin",
        cache: "no-store",
    });

    if (!response.ok) {
        throw new ApiError(response.status);
    }

    return response;
}

async function readJson<T>(path: string, options?: RequestInit): Promise<T> {
    const response = await request(path, options);
    return response.json() as Promise<T>;
}

function postJson(body: object): RequestInit {
    return {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    };
}

export function getAccount(signal?: AbortSignal) {
    return readJson<Account>("/api/auth/me", { signal });
}

export async function signIn(email: string, password: string) {
    // بعد فتح الجلسة نسترجع الحساب وفرعه من الخادم.
    await request("/api/auth/login", postJson({ email, password }));
    return getAccount();
}

export async function signOut() {
    await request("/api/auth/logout", { method: "POST" });
}

export function getBranch(branchId: number, signal?: AbortSignal) {
    return readJson<Branch>(`/api/branches/${branchId}`, { signal });
}

function recordsPath(branchId: number) {
    return `/api/branches/${branchId}/financial-records`;
}

export function getRecords(branchId: number, signal?: AbortSignal) {
    return readJson<FinancialRecord[]>(recordsPath(branchId), { signal });
}

export function createRecord(branchId: number, input: RecordInput) {
    return readJson<FinancialRecord>(recordsPath(branchId), postJson(input));
}

// شكل بيانات الشركة اللي ترجع من ASP.NET Core.
// نعرّف هنا الحقول التي تحتاجها الصفحة للعرض والتعديل.
export type Company = {
  companyId: number;
  name: string;
  description: string | null;
};

// كل نشاط مرتبط بشركة. معرّف النشاط يُستخدم أيضًا كمفتاح عند عرضه في React.
export type BusinessUnit = {
  businessUnitId: number;
  companyId: number;
  name: string;
  sector: string | null;
  description: string | null;
};

// هذه الحقول تُرسل في جسم طلب إنشاء الشركة أو تعديلها.
export type CompanyInput = {
  name: string;
  description: string | null;
};

// النشاط يحتاج نفس حقلَي الاسم والوصف، ومعهما القطاع.
export type BusinessUnitInput = CompanyInput & {
  sector: string;
};

export function getCompanies(signal: AbortSignal) {
  // الباك إند يحدد الشركات المتاحة حسب الحساب المسجّل.
  // signal يسمح للصفحة بإلغاء القراءة إذا غادرها المستخدم.
  return readJson<Company[]>("/api/companies", { signal });
}

export function getBusinessUnits(companyId: number, signal: AbortSignal) {
  // رقم الشركة المختارة يحدد الأنشطة التي نطلبها.
  return readJson<BusinessUnit[]>(
    `/api/companies/${companyId}/business-units`,
    { signal },
  );
}

export function saveCompany(input: CompanyInput, companyId?: number) {
  // وجود رقم الشركة يعني تعديل سجل موجود باستخدام PUT.
  // عند إضافة شركة جديدة نرسل POST إلى مسار الشركات.
  const editing = companyId !== undefined;
  const path = editing ? `/api/companies/${companyId}` : "/api/companies";

  return readJson<Company>(path, {
    method: editing ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function createBusinessUnit(
  companyId: number,
  input: BusinessUnitInput,
) {
  // رقم الشركة يأتي في الرابط. الباك إند يفحص صلاحية الحساب
  // على هذه الشركة قبل حفظ النشاط وإرجاع السجل الجديد.
  return readJson<BusinessUnit>(
    `/api/companies/${companyId}/business-units`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

// ==========================================
// أنواع بيانات الفروع
// ==========================================

// شكل سجل الفرع الذي يعيده الخادم للواجهة.
export type ManagedBranch = {
  branchId: number;
  businessUnitId: number;
  name: string;
  city: string | null;
  address: string | null;
  isActive: boolean;
};

// الحقول التي يرسلها نموذج الفرع عند الحفظ.
export type ManagedBranchInput = {
  name: string;
  city: string | null;
  address: string | null;
  isActive: boolean;
};

// ==========================================
// بناء مسار الفروع التابعة لنشاط
// ==========================================

function branchCollectionPath(companyId: number, businessUnitId: number) {
  // نجمع رقم الشركة ورقم النشاط لبناء المسار المشترك للقراءة والإضافة.
  return `/api/companies/${companyId}/business-units/${businessUnitId}/branches`;
}

// ==========================================
// جلب قائمة الفروع
// ==========================================

export function getManagedBranches(
  companyId: number,
  businessUnitId: number,
  signal: AbortSignal,
) {
  // نمرر إشارة الإلغاء حتى يقدر القسم يوقف القراءة عند تغيير النشاط.
  return readJson<ManagedBranch[]>(
    branchCollectionPath(companyId, businessUnitId),
    { signal },
  );
}

// ==========================================
// إرسال بيانات الفرع للحفظ
// ==========================================

export function saveManagedBranch(
  companyId: number,
  businessUnitId: number,
  input: ManagedBranchInput,
  branchId?: number,
) {
  const collectionPath = branchCollectionPath(companyId, businessUnitId);
  const editing = branchId !== undefined;

  // عند التعديل نضيف رقم الفرع في نهاية المسار.
  // عند الإنشاء نرسل البيانات إلى مجموعة فروع النشاط نفسه.
  return readJson<ManagedBranch>(
    editing ? `${collectionPath}/${branchId}` : collectionPath,
    {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

// ==========================================
// أنواع حسابات الفروع والحقول المرسلة
// ==========================================

export type BranchUserRole = "BRANCH_MANAGER" | "ACCOUNTANT";

export type ManagedBranchUser = {
  userId: number;
  name: string;
  email: string;
  role: BranchUserRole;
  companyId: number;
  branchId: number;
  isActive: boolean;
};

export type BranchUserUpdateInput = {
  name: string;
  role: BranchUserRole;
  isActive: boolean;
};

export type BranchUserCreateInput = BranchUserUpdateInput & {
  email: string;
  password: string;
};

// ==========================================
// مسار حسابات الفرع وطلب عرض القائمة
// ==========================================

function branchUsersPath(
  companyId: number,
  businessUnitId: number,
  branchId: number,
) {
  // نبدأ من مسار الفروع الموجود، ثم نحدد الفرع المطلوب وحساباته.
  return `${branchCollectionPath(companyId, businessUnitId)}/${branchId}/users`;
}

export function getBranchUsers(
  companyId: number,
  businessUnitId: number,
  branchId: number,
  signal: AbortSignal,
) {
  // نمرر إشارة الإلغاء حتى تتوقف القراءة عند الانتقال إلى فرع آخر.
  return readJson<ManagedBranchUser[]>(
    branchUsersPath(companyId, businessUnitId, branchId),
    { signal },
  );
}

// ==========================================
// طلب إنشاء حساب في الفرع
// ==========================================

export function createBranchUser(
  companyId: number,
  businessUnitId: number,
  branchId: number,
  input: BranchUserCreateInput,
) {
  return readJson<ManagedBranchUser>(
    branchUsersPath(companyId, businessUnitId, branchId),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

// ==========================================
// طلب تعديل حساب موجود
// ==========================================

export function updateBranchUser(
  companyId: number,
  businessUnitId: number,
  branchId: number,
  userId: number,
  input: BranchUserUpdateInput,
) {
  // نضيف رقم الحساب إلى مسار القائمة حتى يحدد الخادم السجل المطلوب.
  return readJson<ManagedBranchUser>(
    `${branchUsersPath(companyId, businessUnitId, branchId)}/${userId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}