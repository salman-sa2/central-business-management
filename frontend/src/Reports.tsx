import { useState, useRef } from "react";
import {
  api,
  errorText,
  kinds,
  request,
  type Account,
  type Tree,
  type Branch,
} from "./api";
import { t, date, lang, stamp, creationStamp, money, num } from "./i18n";
import { useData } from "./useData";
import { flushSync } from "react-dom";
import { Printer, Download, SlidersHorizontal } from "lucide-react";
import { Table, Notice, Options, Badge, Pager, DateField } from "./ui";

type Total = {
  sale: number;
  purchase: number;
  expense: number;
  return: number;
  netSales: number;
  balance: number;
};
type Line = {
  id: number;
  branchId: number;
  sourceId: number;
  day: string;
  kind: string;
  amount: number;
  notes: string;
  product: string;
  quantity: number;
  manual: boolean;
  creator: number;
  created: string;
  updated: string;
  actor: string;
  externalId: string;
};
type Log = {
  recordType: string;
  id: number;
  branchId: number;
  sourceId: number;
  kind: string;
  started: string;
  completed: string;
  fileName: string;
  status: string;
  total: number;
  successful: number;
  failed: number;
  actor: string;
  error?: string;
};
type Summary = {
  currency: string;
  balances: { currency: string; totals: Total }[];
  rows: Line[];
  count: number;
  totals: Total;
  daily: { day: string; totals: Total }[];
  comparisons: { branchId: number; totals: Total }[];
  products: {
    unitId: number;
    name: string;
    amount: number;
    quantity: number;
  }[];
  recent: Log[];
};
type Props = {
  tree: Tree;
  account: Account;
  page: string;
  scope?: string;
  id?: string;
  branches: Branch[];
};

type Data = (Summary | { rows: Log[]; count: number }) & {
  actors: { creator: number; actor: string }[];
};
const metrics: (keyof Total)[] = [
  "balance",
  "sale",
  "purchase",
  "expense",
  "return",
  "netSales",
];
export function Reports({ tree, account, page, scope, id, branches }: Props) {
  const [filters, apply] = useState(""),
    [n, move] = useState(1),
    [version, refresh] = useState(0),
    [error, show] = useState("");
  const logs = page === "logs",
    dashboard = page === "dashboard";
  const currencySelect = useRef<HTMLSelectElement>(null);
  const query = new URLSearchParams(filters);
  if (scope && id) query.set(scope, id);
  query.set("page", String(n));
  query.set("logs", String(logs));
  query.set("lang", lang);
  query.set("view", page);
  query.set("v", String(version));
  const path = "reports?" + query;
  const { value: screen, error: loadError } = useData<Data>(path);
  const [actor, chooseActor] = useState("");
  const [generated, setGenerated] = useState("");
  const [paper, print] = useState<Data>();
  const [printing, busy] = useState(false);
  const data = paper ?? screen;
  const report = data && "totals" in data ? data : undefined;
  const currency = report?.currency ?? "TRY";
  const cash = (n: number) => money(n, currency);
  const [filterBranch, selectBranch] = useState("");
  const sources = tree.sources.filter((s) =>
    branches.some((b) => b.branchId === s.branchId),
  );
  const branch = (id: number) => {
    const b = branches.find((b) => b.branchId === id);
    const unit = tree.units.find((u) => u.businessUnitId === b?.businessUnitId);
    return branches.length > 1 && unit ? unit.name + " / " + b?.name : b?.name;
  };
  const source = (id: number) => sources.find((s) => s.id === id)?.name;
  const scopeName =
    [
      tree.companies.find(
        (c) =>
          c.companyId ===
          (scope === "company" ? Number(id) : account.companyId),
      )?.name,
      tree.units.find(
        (u) => scope === "unit" && u.businessUnitId === Number(id),
      )?.name,
      branches.length === 1 ? branches[0].name : "",
    ]
      .filter(Boolean)
      .join(" / ") || t("home");
  const criteria = Array.from(new URLSearchParams(filters)).map(
    ([k, v]) =>
      t(k === "q" ? "search" : k === "kind" ? "type" : k) +
      ": " +
      (k === "branch"
        ? branch(+v)
        : k === "source"
          ? source(+v)
          : k === "actor"
            ? data?.actors.find((a) => a.creator === +v)?.actor
            : k === "from" || k === "to"
              ? date(v)
              : ["sort", "status", "kind"].includes(k)
                ? t(v)
                : v),
  );
  // Yazdırma için sayfalama kaldırılır, aynı kapsam ve filtreler sunucuda tekrar uygulanır.
  async function printAll() {
    busy(true);
    setGenerated(stamp(new Date().toISOString()));
    try {
      const result = await api<Data>(
        path +
          "&print=true" +
          (report && !query.has("currency") ? "&currency=" + currency : ""),
      );
      flushSync(() => print(result));
      window.print();
    } catch (e) {
      show(errorText(e));
    } finally {
      print(undefined);
      busy(false);
    }
  }
  async function download(format: string) {
    try {
      const blob = await (
        await request(
          path +
            "&format=" +
            format +
            (report && !query.has("currency") ? "&currency=" + currency : ""),
        )
      ).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "CBM." + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      show(errorText(e));
    }
  }
  function history(rows: Log[]) {
    return (
      <Table
        headers={[
          "branch",
          "source",
          "type",
          "file",
          "started",
          "completed",
          "status",
          "total",
          "success",
          "failed",
          "actor",
        ]}
        rows={rows.map((l) => [
          branch(l.branchId),
          source(l.sourceId),
          t(l.kind) + (l.recordType ? " · " + t(l.recordType) : ""),
          l.fileName,
          stamp(l.started),
          l.completed && stamp(l.completed),
          <div key={l.id}>
            <Badge value={l.status} />
            {l.error && <small className="error">{t(l.error)}</small>}
          </div>,
          num(l.total),
          num(l.successful),
          num(l.failed),
          l.actor,
        ])}
      />
    );
  }
  const max = Math.max(
    1,
    ...(report?.daily
      .slice(-14)
      .map((d) => Math.max(d.totals.sale, d.totals.expense)) ?? []),
  );
  const groups = report?.comparisons ?? [];
  // Sunucu şube toplamlarını hesaplar; üst düzey gruplarda kuruş cinsinden toplarız.
  function compare(key: "company" | "unit" | "branch") {
    const targets =
      key === "company"
        ? tree.companies.map((c) => ({ id: c.companyId, name: c.name }))
        : key === "unit"
          ? tree.units.map((u) => ({ id: u.businessUnitId, name: u.name }))
          : branches.map((b) => ({ id: b.branchId, name: branch(b.branchId) }));
    const rows = targets.flatMap((x) => {
      const match = groups.filter((g) => {
        const b = branches.find((b) => b.branchId === g.branchId);
        return (
          x.id ===
          (key === "company"
            ? tree.units.find((u) => u.businessUnitId === b?.businessUnitId)
                ?.companyId
            : key === "unit"
              ? b?.businessUnitId
              : b?.branchId)
        );
      });
      const sum = (field: keyof Total) =>
        cash(
          match.reduce((v, g) => v + Math.round(g.totals[field] * 100), 0) /
            100,
        );
      return match.length
        ? [[x.name, sum("sale"), sum("netSales"), sum("balance")]]
        : [];
    });
    return rows.length ? (
      <article key={key}>
        <h3>{t(key)}</h3>
        <Table headers={[key, "SALE", "netSales", "balance"]} rows={rows} />
      </article>
    ) : null;
  }
  return (
    <>
      <div className="printHead">
        <h2>CBM · {t(page)}</h2>
        <p>
          {t("scope")}: {scopeName} · {t("generated")}: {generated} ·{" "}
          {tree.zone}
        </p>
        <p>
          {t("from")}: {query.get("from") || t("all")} — {t("to")}:{" "}
          {query.get("to") || t("all")} {report && currency}
        </p>
        <p>{criteria.join(" · ")}</p>
      </div>
      <form
        className="filters"
        onReset={() => {
          selectBranch("");
          chooseActor("");
          apply("");
          move(1);
          show("");
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const p = new URLSearchParams();
          new FormData(e.currentTarget).forEach((v, k) => {
            if (v) p.set(k, String(v));
          });
          show("");
          apply(p.toString());
          move(1);
          refresh(version + 1);
        }}
      >
        {["from", "to"].map((k) => (
          <label key={k}>
            {t(k)}
            <DateField name={k} />
          </label>
        ))}
        {branches.length > 1 && (
          <label>
            {t("branch")}
            <select
              name="branch"
              value={filterBranch}
              onChange={(e) => selectBranch(e.target.value)}
            >
              <option value="">{t("all")}</option>
              {branches.map((b) => (
                <option key={b.branchId} value={b.branchId}>
                  {
                    tree.units.find(
                      (u) => u.businessUnitId === b.businessUnitId,
                    )?.name
                  }{" "}
                  / {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t("source")}
          <select name="source" key={filterBranch}>
            <option value="">{t("all")}</option>
            {sources
              .filter((s) => !filterBranch || s.branchId === +filterBranch)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {branch(s.branchId)} · {s.name}
                  {!s.active ? " · " + t("inactive") : ""}
                </option>
              ))}
          </select>
        </label>
        {!logs && (
          <label>
            {t("currency")}
            <select ref={currencySelect} name="currency">
              <option value="">{t("automatic")}</option>
              {tree.currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        {!dashboard && (
          <>
            <label>
              {t("search")}
              <input name="q" maxLength={150} />
            </label>
            <label>
              {t("actor")}
              <select
                name="actor"
                value={actor}
                onChange={(e) => chooseActor(e.target.value)}
              >
                <option value="">{t("all")}</option>
                {actor &&
                  !data?.actors.some((x) => String(x.creator) === actor) && (
                    <option value={actor}>#{actor}</option>
                  )}
                {data?.actors.map((x) => (
                  <option value={x.creator} key={x.creator}>
                    {x.actor}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("type")}
              <select name="kind">
                <option value="">{t("all")}</option>
                <Options items={logs ? kinds : [...kinds, "product"]} />
              </select>
            </label>
            {logs ? (
              <label>
                {t("status")}
                <select name="status">
                  <option value="">{t("all")}</option>
                  <Options
                    items={["SUCCESS", "FAILED", "RUNNING", "PARTIAL_SUCCESS"]}
                  />
                </select>
              </label>
            ) : (
              <label>
                {t("sort")}
                <select name="sort">
                  <Options items={["newest", "oldest", "amount"]} />
                </select>
              </label>
            )}
          </>
        )}
        <button>
          <SlidersHorizontal size={15} />
          {t("filter")}
        </button>
        {filters && (
          <button type="reset" className="plain">
            {t("reset")}
          </button>
        )}
      </form>
      {!dashboard && (
        <nav className="tabs">
          {["csv", "xlsx"].map((x) => (
            <button
              className="plain"
              disabled={!data || printing}
              key={x}
              onClick={() => download(x)}
            >
              <Download size={15} />
              {x.toUpperCase()}
            </button>
          ))}
          <button
            className="plain"
            disabled={!data || printing}
            onClick={printAll}
          >
            <Printer size={15} />
            {t("print")}
          </button>
        </nav>
      )}
      {printing && <Notice />}
      {error && <Notice error={error} />}
      {!data ? (
        <Notice error={loadError} />
      ) : report ? (
        <>
          {(report.balances.length > 1 ||
            report.balances.some((b) => b.currency !== currency)) && (
            <article className="balances">
              <strong>{t("currencies")}</strong>
              {report.balances.map((b) => (
                <button
                  key={b.currency}
                  aria-pressed={b.currency === currency}
                  onClick={() => {
                    const p = new URLSearchParams(filters);
                    p.set("currency", b.currency);
                    if (currencySelect.current)
                      currencySelect.current.value = b.currency;
                    apply(p.toString());
                    move(1);
                  }}
                >
                  <bdi dir="ltr">{money(b.totals.balance, b.currency)}</bdi>
                </button>
              ))}
            </article>
          )}
          <div className="cards">
            {metrics.map((k) => {
              const value = cash(report.totals[k]);
              return (
                <article key={k} className={k}>
                  <small>
                    {t(
                      ["balance", "netSales"].includes(k) ? k : k.toUpperCase(),
                    )}
                  </small>
                  <strong
                    dir="ltr"
                    style={{
                      fontSize: `clamp(0.84rem, ${155 / value.length}cqi, var(--amount-size))`,
                    }}
                  >
                    {value}
                  </strong>
                </article>
              );
            })}
          </div>
          {dashboard && (
            <article className="trend">
              <div className="title">
                <h3>
                  {t("trend")} · {currency}
                </h3>
                <small>{t("lastDays")}</small>
              </div>
              <div className="legend">
                <span>{t("SALE")}</span>
                <span>{t("EXPENSE")}</span>
              </div>
              {report.daily.length ? (
                <div className="chart">
                  {report.daily.slice(-14).map((d) => (
                    <div key={d.day}>
                      <span dir="ltr">{num(d.totals.sale)}</span>
                      <div className="pair">
                        {(["sale", "expense"] as const).map((k) => (
                          <i
                            key={k}
                            title={
                              t(k.toUpperCase()) + " · " + cash(d.totals[k])
                            }
                            style={{
                              height:
                                d.totals[k] === 0
                                  ? 0
                                  : Math.max(3, (112 * d.totals[k]) / max),
                            }}
                          />
                        ))}
                      </div>
                      <small>{date(d.day)}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <p>{t("empty")}</p>
              )}
            </article>
          )}
          <article>
            <h3>
              {t(dashboard ? "recent" : "reports")} · {num(report.count)}
            </h3>
            <Table
              headers={[
                "date",
                "branch",
                "type",
                "amount",
                "products",
                ...(!dashboard ? ["quantity"] : []),
                "notes",
                "actor",
                "created",
                ...(!dashboard && !paper ? ["source", "id", "updated"] : []),
                ...(dashboard || paper ? [] : ["void"]),
              ]}
              rows={report.rows
                .slice(0, dashboard ? 6 : paper ? report.rows.length : 25)
                .map((r) => [
                  date(r.day),
                  branch(r.branchId),
                  <Badge key={r.id} value={r.kind} />,
                  cash(r.amount),
                  r.product,
                  ...(!dashboard
                    ? [r.quantity == null ? null : num(r.quantity)]
                    : []),
                  r.notes,
                  r.actor || t("unavailable"),
                  paper ? stamp(r.created) : creationStamp(r.day, r.created),
                  ...(!dashboard && !paper
                    ? [
                        source(r.sourceId),
                        r.manual ? null : r.externalId,
                        stamp(r.updated),
                      ]
                    : []),
                  ...(dashboard || paper
                    ? []
                    : [
                        r.manual &&
                          (account.role !== "ACCOUNTANT" ||
                            account.userId === r.creator) && (
                            <button
                              key={r.id}
                              className="plain"
                              onClick={async () => {
                                const reason = prompt(t("reason"));
                                if (!reason?.trim()) return;
                                try {
                                  await api(
                                    "branches/" +
                                      r.branchId +
                                      "/financial-records/" +
                                      r.id +
                                      "/void",
                                    { reason },
                                  );
                                  refresh(version + 1);
                                } catch (e) {
                                  show(errorText(e));
                                }
                              }}
                            >
                              {t("void")}
                            </button>
                          ),
                      ]),
                ])}
            />
          </article>
          {scope !== "branch" && account.branchId == null && (
            <div className="comparisons">
              {!scope && account.role === "ADMIN" && compare("company")}
              {scope !== "unit" && compare("unit")}
              {compare("branch")}
            </div>
          )}
          {report.products.length > 0 && (
            <article>
              <h3>{t("product")}</h3>
              <Table
                headers={[
                  ...(tree.units.length ? ["unit"] : []),
                  "products",
                  "quantity",
                  "amount",
                ]}
                rows={report.products.map((p) => [
                  ...(tree.units.length
                    ? [
                        tree.units.find((u) => u.businessUnitId === p.unitId)
                          ?.name,
                      ]
                    : []),
                  p.name,
                  num(p.quantity),
                  cash(p.amount),
                ])}
              />
            </article>
          )}
          {dashboard && (
            <article>
              <h3>{t("source")}</h3>
              <Table
                headers={[
                  "branch",
                  "source",
                  "type",
                  "status",
                  "latest",
                  "lastSuccess",
                ]}
                rows={sources
                  .filter(
                    (s) =>
                      (!query.has("branch") ||
                        s.branchId === Number(query.get("branch"))) &&
                      (!query.has("source") ||
                        s.id === Number(query.get("source"))),
                  )
                  .map((s) => [
                    branch(s.branchId),
                    s.name,
                    t(s.kind),
                    <Badge
                      key={s.id}
                      value={s.active ? "active" : "inactive"}
                    />,
                    s.latest ? t(s.latest) : "—",
                    s.lastSuccess ? stamp(s.lastSuccess) : "—",
                  ])}
              />
              <h3>{t("logs")}</h3>
              {history(report.recent)}
            </article>
          )}
        </>
      ) : (
        <article>{history(data.rows as Log[])}</article>
      )}
      {data && !dashboard && <Pager n={n} count={data.count} move={move} />}
    </>
  );
}
