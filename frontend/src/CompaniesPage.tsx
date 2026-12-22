import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  api,
  kinds,
  type Tree,
  type Company,
  type Unit,
  type Branch,
  type Source,
} from "./api";
import { Active, Field, Form, Currency, Badge, Options, Table } from "./ui";

import { t } from "./i18n";

function ApiSettings({
  source,
  defaults,
}: {
  source?: Source;
  defaults: string[];
}) {
  const [selected, setSelected] = useState(
    source?.selectedTypes ?? (source?.types.length ? source.types : ["SALE"]),
  );
  return (
    <fieldset className="api-settings">
      <legend>{t("apiSettings")}</legend>
      <small>{t("endpointHelp")}</small>
      {kinds.map((k) => {
        const checked = selected.includes(k);
        const fallback = defaults.includes(k);
        return (
          <div key={k}>
            <label className="check">
              <input
                type="checkbox"
                name="types"
                value={k}
                checked={checked}
                required={!selected.length && k === kinds[0]}
                onChange={() =>
                  setSelected(
                    checked
                      ? selected.filter((x) => x !== k)
                      : [...selected, k],
                  )
                }
              />
              {t(k)}
            </label>
            <input
              type="url"
              dir="ltr"
              name={"endpoint-" + k}
              maxLength={2048}
              aria-label={t(k) + " · HTTPS URL"}
              placeholder={fallback ? t("serverDefault") : "https://"}
              defaultValue={source?.endpoints?.[k] ?? ""}
              readOnly={!checked}
            />
          </div>
        );
      })}
    </fieldset>
  );
}

type Props = {
  tree: Tree;
  section: string;
  admin: boolean;
  reload: () => void;
  initial: { company?: Company; unit?: Unit; branch?: Branch };
};
export function CompaniesPage({
  tree,
  admin,
  reload,
  initial,
  section,
}: Props) {
  const navigate = useNavigate();
  const [cid, C] = useState(
    initial.company?.companyId ?? tree.companies[0]?.companyId,
  );
  const [uid, U] = useState(initial.unit?.businessUnitId);
  const [bid, B] = useState(initial.branch?.branchId);
  const units = tree.units.filter((u) => u.companyId === cid);
  const c = tree.companies.find((x) => x.companyId === cid),
    u = units.find((x) => x.businessUnitId === uid) ?? units[0];
  const branches = tree.branches.filter(
    (x) => x.businessUnitId === u?.businessUnitId,
  );
  const b = branches.find((x) => x.branchId === bid) ?? branches[0];
  const products = tree.products.filter((p) => p.unitId === u?.businessUnitId);
  const sources = tree.sources.filter((s) => s.branchId === b?.branchId);
  const [search, find] = useState("");
  const root = "companies/" + cid + "/business-units";
  const branchPath = root + "/" + u?.businessUnitId + "/branches";
  async function save(path: string, data: object, isUpdate = false) {
    if (editing && !confirm(t("proceed"))) throw Error(t("cancel"));
    const result = await api<
      | { companyId?: number; businessUnitId?: number; branchId?: number }
      | undefined
    >(path, data, isUpdate ? "PUT" : "POST");
    if (result?.companyId) {
      C(result.companyId);
      U(undefined);
      B(undefined);
    }
    if (result?.businessUnitId) {
      U(result.businessUnitId);
      B(undefined);
    }
    if (result?.branchId) B(result.branchId);
    edit(0);
    setKind("MANUAL");
    setSaved(true);
    reload();
  }
  const [saved, setSaved] = useState(false);
  const [tab, choose] = useState(section === "manage" ? "company" : section);
  const [editing, edit] = useState(0);
  const product = products.find((p) => p.id === editing),
    source = sources.find((s) => s.id === editing);
  const mapping =
    tab === "mapping"
      ? tree.mappings.find(
          (m) => m.id === editing && sources.some((s) => s.id === m.sourceId),
        )
      : undefined;
  const [kind, setKind] = useState("MANUAL");
  function change(k: string) {
    if (k === "users") {
      navigate("/app/users");
      return;
    }
    setSaved(false);
    find("");
    choose(k);
    edit(0);

    setKind("MANUAL");
  }
  return (
    <>
      <article className="grid">
        <label>
          {t("company")}
          <select
            value={cid}
            onChange={(e) => {
              C(+e.target.value);
              U(undefined);
              B(undefined);
              change(tab);
            }}
          >
            {tree.companies.map((x) => (
              <option key={x.companyId} value={x.companyId}>
                {x.name}
                {!x.isActive ? " · " + t("inactive") : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("unit")}
          <select
            value={u?.businessUnitId ?? ""}
            onChange={(e) => {
              U(+e.target.value);
              B(undefined);
              change(tab);
            }}
          >
            {units.map((x) => (
              <option key={x.businessUnitId} value={x.businessUnitId}>
                {x.name}
                {!x.isActive ? " · " + t("inactive") : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("branch")}
          <select
            value={b?.branchId ?? ""}
            onChange={(e) => {
              B(+e.target.value);
              change(tab);
            }}
          >
            {branches.map((x) => (
              <option key={x.branchId} value={x.branchId}>
                {x.name}
                {!x.isActive ? " · " + t("inactive") : ""}
              </option>
            ))}
          </select>
        </label>
      </article>
      <nav className="tabs">
        {[
          "company",
          "unit",
          "branch",
          "products",
          "source",
          "mapping",
          "users",
        ].map((k) => (
          <button
            key={k}
            className={tab === k ? "" : "plain"}
            onClick={() => change(k)}
          >
            {t(k)}
          </button>
        ))}
      </nav>
      <article
        onChange={() => setSaved(false)}
        key={[cid, u?.businessUnitId, b?.branchId, tab, editing].join(":")}
      >
        {saved && <small role="status">{t("saved")}</small>}
        <div className="title">
          <h3>{t(tab)}</h3>
          {editing !== 0 && (
            <button className="plain" onClick={() => change(tab)}>
              {t("new")}
            </button>
          )}
        </div>
        {tab === "company" && (
          <>
            {c && (
              <p>
                <bdi>{c.name}</bdi> · {c.currency} ·{" "}
                <Badge value={c.isActive ? "active" : "inactive"} />{" "}
                {c.description}
              </p>
            )}
            {admin && (
              <>
                {c && (
                  <button className="plain" onClick={() => edit(c.companyId)}>
                    {t("edit")}
                  </button>
                )}
                <Form
                  label={editing ? "save" : "new"}
                  submit={(f) =>
                    save(
                      editing ? "companies/" + cid : "companies",
                      { ...Object.fromEntries(f), isActive: f.has("active") },
                      !!editing,
                    )
                  }
                >
                  <Field name="name" value={editing ? c?.name : ""} />
                  <Currency
                    items={tree.currencies}
                    value={editing && c ? c.currency : "TRY"}
                  />
                  <Active value={!editing || c?.isActive} />
                  <Field
                    name="description"
                    optional
                    value={editing ? c?.description : ""}
                    max={1000}
                  />
                </Form>
                <p>{t("currencyHelp")}</p>
              </>
            )}
          </>
        )}
        {tab === "unit" && c && (
          <>
            {u && (
              <button className="plain" onClick={() => edit(u.businessUnitId)}>
                {t("edit")}
              </button>
            )}
            <Form
              label={editing ? "save" : "new"}
              submit={(f) =>
                save(
                  editing ? "workspace/units/" + editing : root,
                  { ...Object.fromEntries(f), isActive: f.has("active") },
                  !!editing,
                )
              }
            >
              <Field name="name" value={editing ? u?.name : ""} />
              <Active value={!editing || u.isActive} />
              <Field
                name="sector"
                value={editing ? u?.sector : ""}
                optional
                max={100}
              />
              <Field
                name="description"
                value={editing ? u?.description : ""}
                optional
                max={1000}
              />
            </Form>
          </>
        )}
        {tab === "branch" && u && (
          <>
            {b && (
              <button className="plain" onClick={() => edit(b.branchId)}>
                {t("edit")}
              </button>
            )}
            <Form
              label={editing ? "save" : "new"}
              submit={(f) =>
                save(
                  branchPath + (editing ? "/" + editing : ""),
                  { ...Object.fromEntries(f), isActive: f.has("active") },
                  !!editing,
                )
              }
            >
              <Field name="name" value={editing ? b?.name : ""} />
              <Field
                name="city"
                value={editing ? b?.city : ""}
                optional
                max={100}
              />
              <Field
                name="address"
                value={editing ? b?.address : ""}
                optional
                max={500}
              />
              <Active value={!editing || b.isActive} />
            </Form>
          </>
        )}
        {tab === "products" && u && (
          <>
            <Form
              submit={(f) =>
                save("workspace/products" + (editing ? "/" + editing : ""), {
                  unitId: u.businessUnitId,
                  name: f.get("name"),
                  category: f.get("category"),
                  code: f.get("productCode"),
                  active: f.has("active"),
                })
              }
            >
              <Field name="productCode" value={product?.code} max={100} />
              <Field name="name" value={product?.name} />
              <Field
                name="category"
                optional
                value={product?.category}
                max={100}
              />
              <Active value={product?.active} />
            </Form>
            <label>
              {t("search")}
              <input value={search} onChange={(e) => find(e.target.value)} />
            </label>
            <Table
              headers={["productCode", "name", "category", "status", "edit"]}
              rows={products
                .filter((p) =>
                  (p.code + " " + p.name + " " + p.category)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((p) => [
                  p.code,
                  p.name,
                  p.category,
                  <Badge key={p.id} value={p.active ? "active" : "inactive"} />,
                  <button key={p.id} onClick={() => edit(p.id)}>
                    {t("edit")}
                  </button>,
                ])}
            />
          </>
        )}
        {tab === "source" && b && (
          <>
            <Form
              submit={(f) =>
                save("workspace/sources" + (editing ? "/" + editing : ""), {
                  branchId: b.branchId,
                  name: f.get("name"),
                  kind,
                  types: f.getAll("types"),
                  endpoints:
                    kind === "API"
                      ? Object.fromEntries(
                          kinds
                            .map((k) => [
                              k,
                              String(f.get("endpoint-" + k) ?? "").trim(),
                            ])
                            .filter(([, url]) => url),
                        )
                      : undefined,
                  active: f.has("active"),
                })
              }
            >
              <Field name="name" value={source?.name} />
              <label>
                {t("type")}
                <select
                  disabled={!!source}
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  <Options items={["MANUAL", "FILE", "API"]} />
                </select>
              </label>
              <Active value={source?.active} />
              {kind === "API" ? (
                <ApiSettings
                  source={source}
                  defaults={source?.serverTypes ?? tree.apiDefaults ?? []}
                />
              ) : (
                <div className="checks" key={kind}>
                  {kinds.map((k) => (
                    <label className="check" key={k}>
                      <input
                        type="checkbox"
                        name="types"
                        value={k}
                        defaultChecked={!source || source.types.includes(k)}
                      />
                      {t(k)}
                    </label>
                  ))}
                </div>
              )}
            </Form>
            <Table
              headers={["name", "type", "status", "latest", "edit"]}
              rows={sources.map((s) => [
                s.name,
                t(s.kind),
                <Badge key={s.id} value={s.active ? "active" : "inactive"} />,
                s.latest ? t(s.latest) : "—",
                <button
                  key={s.id}
                  onClick={() => {
                    edit(s.id);
                    setKind(s.kind);
                  }}
                >
                  {t("edit")}
                </button>,
              ])}
            />
          </>
        )}
        {tab === "mapping" && b && (
          <>
            <Form
              submit={(f) =>
                save(
                  "workspace/mappings" + (mapping ? "/" + mapping.id : ""),
                  {
                    sourceId: mapping?.sourceId ?? Number(f.get("source")),
                    productId: Number(f.get("products")),
                    code: mapping?.code ?? f.get("code"),
                  },
                  !!mapping,
                )
              }
            >
              <label>
                {t("source")}
                <select
                  name="source"
                  required
                  disabled={!!mapping}
                  defaultValue={mapping?.sourceId}
                >
                  {sources
                    .filter((s) => s.active && s.kind !== "MANUAL")
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {t("products")}
                <select
                  name="products"
                  required
                  defaultValue={mapping?.productId}
                >
                  {products
                    .filter((p) => p.active)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                </select>
              </label>
              {mapping ? (
                <label>
                  {t("code")}
                  <input readOnly value={mapping.code} dir="auto" />
                </label>
              ) : (
                <Field name="code" max={100} />
              )}
            </Form>
            <Table
              headers={[
                "source",
                "code",
                "productCode",
                "products",
                "status",
                "edit",
              ]}
              rows={tree.mappings
                .filter((m) => sources.some((s) => s.id === m.sourceId))
                .map((m) => [
                  sources.find((s) => s.id === m.sourceId)?.name,
                  m.code,
                  products.find((p) => p.id === m.productId)?.code,
                  products.find((p) => p.id === m.productId)?.name,
                  <Badge
                    key={m.id}
                    value={
                      products.some((p) => p.id === m.productId && p.active) &&
                      sources.some((s) => s.id === m.sourceId && s.active)
                        ? "active"
                        : "inactive"
                    }
                  />,
                  <button
                    key={"m" + m.id}
                    className="plain"
                    disabled={
                      !sources.some((s) => s.id === m.sourceId && s.active)
                    }
                    onClick={() => edit(m.id)}
                  >
                    {t("edit")}
                  </button>,
                ])}
            />
          </>
        )}
        {((tab === "unit" && !c) ||
          (["branch", "products"].includes(tab) && !u) ||
          (["mapping", "source"].includes(tab) && !b)) && <p>{t("empty")}</p>}
      </article>
    </>
  );
}
