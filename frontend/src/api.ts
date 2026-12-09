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