import { t } from "./i18n";
export type Account = {
  name: string;
  role: string;
  userId: number;
  email?: string;
  companyId: number | null;
  branchId: number | null;
};
export type Company = {
  currency: string;
  isActive: boolean;
  companyId: number;
  name: string;
  description?: string;
};
export type Unit = {
  isActive: boolean;
  businessUnitId: number;
  companyId: number;
  name: string;
  description?: string;
  sector?: string;
};
export type Branch = {
  currency: string;
  enabled: boolean;
  branchId: number;
  businessUnitId: number;
  name: string;
  city?: string;
  address?: string;
  isActive: boolean;
};
export type Product = {
  id: number;
  unitId: number;
  name: string;
  code: string;
  category?: string;
  active: boolean;
};
export type Source = {
  id: number;
  branchId: number;
  name: string;
  kind: string;
  active: boolean;
  types: string[];
  capabilities: string[];
  selectedTypes?: string[] | null;
  serverTypes?: string[] | null;
  endpoints?: Record<string, string> | null;
  lastSuccess?: string;
  latest?: string;
};
export type Tree = {
  apiDefaults?: string[] | null;
  currencies: string[];
  zone: string;
  companies: Company[];
  units: Unit[];
  branches: Branch[];
  products: Product[];
  sources: Source[];
  mappings: { id: number; code: string; sourceId: number; productId: number }[];
};
export const kinds = ["SALE", "PURCHASE", "EXPENSE", "RETURN"];
export class ApiError extends Error {
  status: number;
  constructor(status: number, code?: string) {
    super(
      t(
        code ??
          (
            {
              400: "invalid",
              401: "expired",
              403: "denied",
              404: "empty",
              409: "conflict",
              413: "large",
              429: "limit",
            } as Record<number, string>
          )[status] ??
          "offline",
      ),
    );
    this.status = status;
  }
}
// Aynı kaynaktan gelen yazma isteklerine sunucunun doğruladığı başlık eklenir.
export async function request(
  path: string,
  body?: object,
  method = body ? "POST" : "GET",
  signal?: AbortSignal,
) {
  const file = body instanceof FormData;
  const response = await fetch("/api/" + path, {
    method,
    signal,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "X-CBM": "1",
      ...(!file && body ? { "Content-Type": "application/json" } : {}),
    },
    body: file ? body : JSON.stringify(body),
  }).catch((e) => {
    if (signal?.aborted) throw e;
    throw new ApiError(0);
  });
  if (!response.ok) {
    if (response.status === 401 && location.pathname.startsWith("/app"))
      location.replace("/login");
    const detail = await response.json().catch(() => null);
    const code = detail?.code;
    throw new ApiError(
      response.status,
      [
        "mappingExists",
        "invalidEndpoint",
        "duplicate",
        "badCurrency",
        "overlap",
        "inactiveSource",
        "providerAuth",
        "badResponse",
        "timeout",
      ].includes(code)
        ? code
        : undefined,
    );
  }
  return response;
}
export async function api<T = void>(
  path: string,
  body?: object,
  method?: string,
  signal?: AbortSignal,
): Promise<T> {
  const res = await request(path, body, method, signal);
  return res.status === 204 ? (undefined as T) : res.json();
}
export function errorText(e: unknown) {
  return e instanceof ApiError ? e.message : t("offline");
}
