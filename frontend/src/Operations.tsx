import { useState } from "react";
import { Link } from "react-router-dom";
import { api, errorText, type Tree, type Branch } from "./api";
import { t, today, num } from "./i18n";
import { Form, Options, Table, Currency, DateField } from "./ui";

type Props = { tree: Tree; branches: Branch[]; reload?: () => void };
export function Entry(props: Props) {
  return <Operation {...props} manual />;
}
export function Imports(props: Props) {
  return <Operation {...props} manual={false} />;
}

// Kaynak değiştiğinde eski dosya, ön izleme ve eşlemeler sıfırlanır.
function Operation({
  tree,
  branches,
  manual,
  reload,
}: Props & { manual: boolean }) {
  const [selected, select] = useState(0);
  const [sid, setSource] = useState(0);
  const available = branches.filter(
    (b) =>
      b.enabled &&
      tree.sources.some(
        (s) =>
          s.active &&
          s.branchId === b.branchId &&
          (s.kind === "MANUAL") === manual,
      ),
  );
  const b =
    available.find((x) => x.branchId === selected) ??
    (available.length === 1 ? available[0] : undefined);
  const sources = tree.sources.filter(
    (s) =>
      s.active &&
      s.branchId === b?.branchId &&
      (s.kind === "MANUAL") === manual,
  );
  const s = sources.find((x) => x.id === sid) ?? sources[0];
  if (!available.length)
    return (
      <article>
        {manual ? t("empty") + " · " + t("source") : t("noImportSource")}
      </article>
    );
  return (
    <article>
      <div className="grid">
        <label>
          {t("branch")}
          <select
            value={b?.branchId ?? ""}
            onChange={(e) => select(+e.target.value)}
          >
            <option value="">{t("selectBranch")}</option>
            {available.map((x) => (
              <option key={x.branchId} value={x.branchId}>
                {[
                  tree.units.find((u) => u.businessUnitId === x.businessUnitId)
                    ?.name,
                  x.name,
                ]
                  .filter(Boolean)
                  .join(" / ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("source")}
          <select
            value={s?.id ?? ""}
            disabled={!b}
            onChange={(e) => setSource(+e.target.value)}
          >
            {sources.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!s || !b ? (
        <p>{t("selectBranch")}</p>
      ) : !s.types.length ? (
        <p>
          {t("noTypes")}{" "}
          {tree.companies.length > 0 && (
            <Link to={"/app/source/branch/" + b.branchId}>{t("source")}</Link>
          )}
        </p>
      ) : manual ? (
        <Manual
          key={s.id}
          source={s}
          currency={b.currency}
          items={tree.currencies}
          reload={reload}
        />
      ) : (
        <Upload
          key={s.id}
          source={s}
          currency={b.currency}
          items={tree.currencies}
          reload={reload}
        />
      )}
    </article>
  );
}

function amount(value: string) {
  let v = value
    .trim()
    .replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15));
  if (/^\d{1,3}(٬\d{3})+(٫\d{1,2})?$/.test(v)) v = v.replaceAll("٬", "");
  if (/^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(v)) v = v.replaceAll(",", "");
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(v)) v = v.replaceAll(".", "");
  if (!/^\d{1,12}([٫.,]\d{1,2})?$/.test(v)) throw Error(t("invalid"));
  return Number(v.replace(/[٫,]/, "."));
}
type SourceProps = {
  source: Tree["sources"][number];
  currency: string;
  items: string[];
  reload?: () => void;
};
function Manual({ source: s, currency, items }: SourceProps) {
  const [id, change] = useState(() => crypto.randomUUID());
  return (
    <Form
      reset
      submit={async (f) => {
        await api("branches/" + s.branchId + "/financial-records", {
          recordDate: f.get("date"),
          recordType: f.get("type"),
          amount: amount(String(f.get("amount"))),
          notes: f.get("notes"),
          currency: f.get("currency"),
          requestId: id,
          dataSourceId: s.id,
        });
        change(crypto.randomUUID());
      }}
    >
      <label>
        {t("date")}
        <DateField name="date" initial={today()} />
      </label>
      <label>
        {t("type")}
        <select name="type">
          <Options items={s.types} />
        </select>
      </label>
      <Currency value={currency} items={items} />
      <label>
        {t("amount")}
        <input name="amount" inputMode="decimal" required />
      </label>
      <label>
        {t("notes")}
        <textarea name="notes" maxLength={1000} dir="auto" />
      </label>
    </Form>
  );
}
type Preview = {
  issues?: { row: number; code: string; reference?: string }[];
  map?: Record<string, string>;
  headers?: string[];
  sheets?: string[];
  rows?: string[][];
  total: number;
  digest?: string;
  imported?: number;
};
function Upload({ source: s, items, currency, reload }: SourceProps) {
  const [filename, file] = useState(""),
    [kind, pickKind] = useState(s.types[0]);
  const rest = s.kind === "API";
  const [result, set] = useState<Preview>();
  const [map, update] = useState<Record<string, string>>({});
  const [sheet, pick] = useState("");
  const [busy, wait] = useState(false),
    [message, say] = useState("");
  const [verified, verify] = useState(false);
  async function run(data: FormData, confirm: boolean) {
    if (busy) return;
    wait(true);
    say("");
    data.set("sourceId", String(s.id));
    if (sheet) data.set("sheet", sheet);
    if (Object.keys(map).length) data.set("mapping", JSON.stringify(map));
    if (confirm && result?.digest) data.set("confirm", result.digest);
    try {
      const next = await api<Preview>("imports", data);
      set(next);
      if (next.imported || next.issues?.length) reload?.();
      update(next.map ?? {});
      verify(!!next.digest && !next.issues?.length);
      if (next.sheets?.length && !sheet) pick(next.sheets[0]);
    } catch (e) {
      say(errorText(e));
      verify(false);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>
        {!rest && t("instructions")} {t("atomic")}{" "}
        {!rest && t("currencyImport")}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            new FormData(e.currentTarget),
            (e.nativeEvent as SubmitEvent).submitter?.id === "confirm",
          );
        }}
      >
        <fieldset
          disabled={busy}
          className="grid"
          onChange={() => {
            set(undefined);
            update({});
            pick("");
            verify(false);
            say("");
          }}
        >
          <label>
            {t("type")}
            <select
              name="type"
              value={kind}
              onChange={(e) => pickKind(e.target.value)}
            >
              <Options items={s.types} />
            </select>
          </label>
          {rest ? (
            <>
              <label>
                {t("from")}
                <DateField name="from" />
              </label>
              <label>
                {t("to")}
                <DateField name="to" />
              </label>
              <button
                type="button"
                className="plain"
                disabled={busy}
                onClick={async () => {
                  wait(true);
                  try {
                    await api("imports/" + s.id + "/test?type=" + kind, {});
                    say(t("success"));
                  } catch (e) {
                    say(errorText(e));
                  } finally {
                    wait(false);
                  }
                }}
              >
                {t("test")}
              </button>
            </>
          ) : (
            <>
              <label className="file">
                {t("file")} · CSV / XLSX
                <span>
                  <bdi>{filename || t("chooseFile")}</bdi>
                </span>
                <input
                  type="file"
                  required
                  name="file"
                  accept=".csv,.xlsx"
                  onChange={(e) => file(e.target.files?.[0]?.name ?? "")}
                />
              </label>
              <Currency items={items} value={currency} />
              <label>
                {t("encoding")}
                <select name="encoding">
                  <option value="utf8">UTF-8</option>
                  <option value="1254">Windows-1254</option>
                  <option value="1256">Windows-1256</option>
                </select>
              </label>
            </>
          )}
        </fieldset>
        {result?.sheets?.length ? (
          <label>
            {t("sheet")}
            <select
              disabled={busy}
              value={sheet}
              onChange={(e) => {
                pick(e.target.value);
                verify(false);
                update({});
              }}
            >
              {result.sheets.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ) : null}
        {!rest && (
          <div className="grid">
            {Object.keys(map).map((k) => (
              <label key={k}>
                {t(k)}
                <select
                  disabled={busy}
                  value={map[k]}
                  onChange={(e) => {
                    update({ ...map, [k]: e.target.value });
                    verify(false);
                  }}
                >
                  <option value="">—</option>
                  {result?.headers?.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
        {result?.headers && (
          <>
            <p>
              {t("total")}: {num(result.total)}
            </p>
            <Table
              raw
              headers={result.headers.map((h) =>
                rest ? t(Object.keys(map).find((k) => map[k] === h) ?? h) : h,
              )}
              rows={result.rows ?? []}
            />
          </>
        )}
        <div className="issues" role="alert">
          {result?.issues?.map((x, i) => (
            <p key={i} className="error">
              {x.row ? t("row") + " " + num(x.row) + " · " : ""}
              {t(x.code)} <bdi>{x.reference}</bdi>
            </p>
          ))}
        </div>
        <nav>
          <button disabled={busy}>{t(busy ? "loading" : "inspect")}</button>
          {verified && (
            <button id="confirm" disabled={busy}>
              {t(rest ? "sync" : "confirm")}
            </button>
          )}
        </nav>
        <p role="status">
          {message ||
            (result?.imported
              ? t("success") + " · " + num(result.imported)
              : "")}
        </p>
      </form>
    </>
  );
}
