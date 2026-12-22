import {
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type FormEvent,
} from "react";

import { Link } from "react-router-dom";
import { lang, t, num, date } from "./i18n";

export function Language() {
  return (
    <select
      aria-label={t("language")}
      value={lang}
      onChange={(e) => {
        localStorage.setItem("cbm.lang", e.target.value);
        location.reload();
      }}
    >
      <option value="en">English</option>
      <option value="ar">العربية</option>
      <option value="tr">Türkçe</option>
    </select>
  );
}
export function Brand({ inside = false }: { inside?: boolean }) {
  return (
    <Link className="brand" to={inside ? "/app" : "/"} dir="ltr">
      <img width="36" height="36" src="/favicon.svg" alt="" />
      CBM
    </Link>
  );
}

export function Notice({ error }: { error?: string }) {
  return error ? (
    <div className="notice">
      <p role="status" className="error">
        {error}
      </p>
      {error === t("offline") && (
        <button onClick={() => location.reload()}>{t("retry")}</button>
      )}
    </div>
  ) : (
    <div role="status" aria-label={t("loading")} className="skeleton">
      <i />
      <i />
      <i />
    </div>
  );
}
export function Form({
  children,
  submit,
  label = "save",
  reset = false,
}: {
  children: ReactNode;
  submit: (data: FormData) => Promise<unknown>;
  label?: string;
  reset?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    setDone(false);
    try {
      await submit(new FormData(form));
      if (reset) form.reset();
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("offline"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="grid" onSubmit={send} onChange={() => setDone(false)}>
      {children}
      <button disabled={busy}>{t(busy ? "loading" : label)}</button>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : (
        done && <small role="status">{t("saved")}</small>
      )}
    </form>
  );
}
export function Field({
  name,
  value,
  type = "text",
  optional = false,
  max = 150,
}: {
  name: string;
  value?: string | null;
  type?: string;
  optional?: boolean;
  max?: number;
}) {
  return (
    <label>
      {t(name)}
      <input
        name={name}
        defaultValue={value ?? ""}
        type={type}
        required={!optional}
        maxLength={max}
        dir="auto"
      />
    </label>
  );
}
export function Active({ value = true }: { value?: boolean }) {
  return (
    <label className="check">
      <input type="checkbox" name="active" defaultChecked={value} />
      {t("active")}
    </label>
  );
}
export function Options({ items }: { items: string[] }) {
  return items.map((x) => (
    <option key={x} value={x}>
      {t(x)}
    </option>
  ));
}
export function Table({
  headers,
  rows,
  raw,
}: {
  headers: string[];
  rows: ReactNode[][];
  raw?: boolean;
}) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th scope="col" className={column(h)} key={h}>
                {raw ? h : t(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j} className={column(headers[j])}>
                  {typeof cell === "string" ? (
                    <bdi>{cell || "—"}</bdi>
                  ) : (
                    (cell ?? "—")
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="empty">{t("empty")}</p>
  );
}

function column(h: string) {
  return [
    "quantity",
    "amount",
    "SALE",
    "netSales",
    "balance",
    "total",
    "success",
    "failed",
    "price",
  ].includes(h)
    ? "numeric"
    : [
          "code",
          "id",
          "productCode",
          "file",
          "date",
          "started",
          "completed",
          "created",
          "updated",
          "email",
        ].includes(h)
      ? "nowrap"
      : "";
}
export function Badge({ value }: { value: string }) {
  return <span className={"badge " + value}>{t(value)}</span>;
}
export function Pager({
  n,
  count,
  move,
}: {
  n: number;
  count: number;
  move: (page: number) => void;
}) {
  return (
    <nav className="pager">
      <button className="plain" disabled={n <= 1} onClick={() => move(n - 1)}>
        {t("back")}
      </button>
      <bdi>
        {num(n)} / {num(Math.max(1, Math.ceil(count / 25)))}
      </bdi>{" "}
      · {num(count)}
      <button
        className="plain"
        disabled={n * 25 >= count}
        onClick={() => move(n + 1)}
      >
        {t("next")}
      </button>
    </nav>
  );
}
export function Currency({ items, value }: { items: string[]; value: string }) {
  return (
    <label>
      {t("currency")}
      <select name="currency" defaultValue={value} dir="ltr">
        {items.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </label>
  );
}
// Odak dışındaki metni sistem dili yerine uygulama dilinde gösteririz.
export function DateField({
  name,
  initial = "",
}: {
  name: string;
  initial?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [value, set] = useState(initial);
  useEffect(() => {
    const form = input.current?.form;
    const reset = () => set(initial);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [initial]);
  return (
    <span className="dateBox">
      <input
        ref={input}
        type="date"
        lang={lang}
        name={name}
        required={!!initial}
        max={initial || undefined}
        defaultValue={initial}
        onChange={(e) => set(e.target.value)}
      />
      <bdi aria-hidden="true">{value ? date(value) : t("dateHint")}</bdi>
    </span>
  );
}
