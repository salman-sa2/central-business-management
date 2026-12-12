import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
    ApiError, createRecord, getAccount, getBranch, getRecords,
    recordLabels, signIn, signOut,
    type Account, type Branch, type FinancialRecord, type RecordType,
} from "./api";
import { CompaniesPage } from "./CompaniesPage";

const amountFormatter = new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

function errorText(error: unknown) {
    return error instanceof Error ? error.message : "İşlem tamamlanamadı.";
}

function todayInRiyadh() {
    // نبدأ بتاريخ اليوم بتوقيت الرياض وننسقه لحقل التاريخ.
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Riyadh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());

    const date = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${date.year}-${date.month}-${date.day}`;
}

function Login({ onSuccess, notice }: {
    onSuccess: (account: Account) => void;
    notice: string;
}) {
    const [error, setError] = useState(notice);
    const [busy, setBusy] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;

        const fields = new FormData(event.currentTarget);
        const email = String(fields.get("email") ?? "").trim();
        const password = String(fields.get("password") ?? "");

        setBusy(true);
        setError("");

        try {
            // نفتح الجلسة ثم ننتقل إلى شاشة الحساب الذي أعاده الخادم.
            onSuccess(await signIn(email, password));
        } catch (failure) {
            setError(
                failure instanceof ApiError && failure.status === 401
                    ? "E-posta veya şifre hatalı."
                    : errorText(failure),
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <main className="login">
            <form className="card fields" onSubmit={submit}>
                <p className="brand">Nova Yönetim</p>
                <h1>Oturum Aç</h1>

                <label>E-posta
                    <input name="email" type="email" autoComplete="username" required />
                </label>

                <label>Şifre
                    <input name="password" type="password" autoComplete="current-password" required />
                </label>

                {error && <p className="error" role="alert">{error}</p>}
                <button disabled={busy}>{busy ? "Giriş yapılıyor…" : "Giriş Yap"}</button>
            </form>
        </main>
    );
}

function Ledger({ account, onSessionEnd }: {
    account: Account;
    onSessionEnd: (message?: string) => void;
}) {
    const branchId = account.branchId;
    const [branch, setBranch] = useState<Branch | null>(null);
    const [records, setRecords] = useState<FinancialRecord[]>([]);
    const [loadError, setLoadError] = useState("");
    const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);
    const [pending, setPending] = useState<"save" | "logout" | null>(null);

    useEffect(() => {
        if (branchId === null) return;

        const controller = new AbortController();

        // نقرأ تفاصيل الفرع وسجله معًا باستخدام صلاحية الحساب.
        Promise.all([
            getBranch(branchId, controller.signal),
            getRecords(branchId, controller.signal),
        ]).then(([branchData, rows]) => {
            if (controller.signal.aborted) return;
            setBranch(branchData);
            setRecords(rows);
        }).catch(error => {
            if (controller.signal.aborted) return;
            if (error instanceof ApiError && error.status === 401) {
                onSessionEnd(error.message);
                return;
            }
            setLoadError(errorText(error));
        });

        return () => controller.abort();
    }, [branchId, onSessionEnd]);

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (branchId === null || !branch?.isActive || pending) return;

        const form = event.currentTarget;
        const fields = new FormData(form);
        const amount = String(fields.get("amount") ?? "").trim().replace(",", ".");

        // نقبل الفاصلة التركية أو النقطة، وبحد أقصى منزلتين عشريتين.
        if (!/^\d{1,12}(\.\d{1,2})?$/.test(amount)) {
            setFeedback({ kind: "error", text: "Tutarı en fazla iki ondalık basamakla girin." });
            return;
        }

        setPending("save");
        setFeedback(null);

        try {
            const saved = await createRecord(branchId, {
                recordType: String(fields.get("recordType")) as RecordType,
                recordDate: String(fields.get("recordDate")),
                amount: Number(amount),
                notes: String(fields.get("notes") ?? "").trim() || null,
            });

            // نعرض القيد الذي أعاده الخادم بعد الحفظ ونرتب السجل من الأحدث.
            setRecords(current => [saved, ...current].sort((a, b) =>
                b.recordDate.localeCompare(a.recordDate) ||
                b.financialRecordId - a.financialRecordId,
            ));

            form.reset();
            setFeedback({ kind: "success", text: `Kayıt #${saved.financialRecordId} kaydedildi.` });
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                onSessionEnd(error.message);
                return;
            }
            setFeedback({ kind: "error", text: errorText(error) });
        } finally {
            setPending(null);
        }
    }

    async function logout() {
        if (pending) return;
        setPending("logout");

        try {
            await signOut();
            onSessionEnd();
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                onSessionEnd();
                return;
            }
            setFeedback({ kind: "error", text: errorText(error) });
        } finally {
            setPending(null);
        }
    }

    return (
        <main className="shell">
            <header className="topbar">
                <div>
                    <p className="brand">Nova Yönetim</p>
                    <span>{account.name} · {account.role === "ACCOUNTANT" ? "Muhasebeci" : account.role}</span>
                </div>
                <button type="button" onClick={logout} disabled={pending !== null}>Çıkış Yap</button>
            </header>

            <h1>Finansal Kayıtlar</h1>
            {branch && <p className="branch">{branch.name}</p>}
            {feedback && (
                <p className={feedback.kind} role={feedback.kind === "error" ? "alert" : "status"}>
                    {feedback.text}
                </p>
            )}
            {loadError && <p className="error" role="alert">{loadError}</p>}
            {branchId === null && <p>Bu hesaba atanmış bir şube bulunmuyor.</p>}
            {branchId !== null && !branch && !loadError && <p>Şube kayıtları yükleniyor…</p>}

            {branch && (
                <div className="layout">
                    <section className="card">
                        <h2>Yeni Kayıt</h2>
                        <form onSubmit={save}>
                            <fieldset className="fields" disabled={pending !== null || !branch.isActive}>
                                <label>Kayıt Türü
                                    <select name="recordType" defaultValue="EXPENSE">
                                        {Object.entries(recordLabels).map(([code, label]) => (
                                            <option key={code} value={code}>{label}</option>
                                        ))}
                                    </select>
                                </label>
                                <label>Tarih
                                    <input name="recordDate" type="date" defaultValue={todayInRiyadh()} required />
                                </label>
                                <label>Tutar
                                    <input name="amount" inputMode="decimal" placeholder="0,00" required />
                                </label>
                                <label>Not
                                    <textarea name="notes" rows={3} />
                                </label>
                                <button>{pending === "save" ? "Kaydediliyor…" : "Kaydet"}</button>
                            </fieldset>
                        </form>
                        {!branch.isActive && <p>Bu şube pasif.</p>}
                    </section>

                    <section className="card">
                        <h2>Şube Kayıtları</h2>
                        {records.length === 0 ? <p>Henüz kayıt yok.</p> : (
                            <div className="table-scroll">
                                <table>
                                    <thead>
                                        <tr><th>Tarih</th><th>Tür</th><th>Not</th><th>Tutar</th></tr>
                                    </thead>
                                    <tbody>
                                        {records.map(record => (
                                            <tr key={record.financialRecordId}>
                                                <td>{record.recordDate.split("-").reverse().join(".")}</td>
                                                <td>{recordLabels[record.recordType]}</td>
                                                <td>{record.notes || "—"}</td>
                                                <td className="amount">{amountFormatter.format(record.amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
            )}
        </main>
    );
}

export default function App() {
    const [account, setAccount] = useState<Account | null>(null);
    const [checking, setChecking] = useState(true);
    const [notice, setNotice] = useState("");

    const endSession = useCallback((message = "") => {
        setAccount(null);
        setNotice(message);
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        // عند تحديث الصفحة نتأكد هل جلسة الدخول ما زالت صالحة.
        getAccount(controller.signal).then(current => {
            if (!controller.signal.aborted) setAccount(current);
        }).catch(error => {
            if (!controller.signal.aborted &&
                !(error instanceof ApiError && error.status === 401)) {
                setNotice(errorText(error));
            }
        }).finally(() => {
            if (!controller.signal.aborted) setChecking(false);
        });

        return () => controller.abort();
    }, []);

    if (checking) return <p className="shell">Oturum kontrol ediliyor…</p>;
    if (!account) return <Login onSuccess={setAccount} notice={notice} />;

    // بعد التأكد من الجلسة نختار الشاشة حسب الدور الذي أعاده الباك إند.
    if (account.role === "ADMIN" || account.role === "COMPANY_MANAGER") {
    return (
        <CompaniesPage account={account} onSessionEnd={endSession} />
    );
    }

    // حسابات الفروع تدخل إلى شاشة السجلات المالية.
    return <Ledger account={account} onSessionEnd={endSession} />;
}