import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { api, ApiError, type Account, type Tree } from "./api";
import { Brand, Language, Form, Field, Notice } from "./ui";
import { useData } from "./useData";
import { t, lang, setZone } from "./i18n";
import { CompaniesPage } from "./CompaniesPage";
import { Reports } from "./Reports";
import { Entry, Imports } from "./Operations";
import { Directory } from "./Directory";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  PenLine,
  RefreshCw,
  History,
  Building2,
  Users,
  Package,
  Database,
  ShieldCheck,
  PanelLeft,
  Network,
  Store,
  LogOut,
  ArrowUpRight,
  LockKeyhole,
  Layers,
  FileChartColumn,
  Waypoints,
  SquareCheck,
} from "lucide-react";
import "./App.css";

function PublicHeader() {
  return (
    <header>
      <Brand />
      <nav>
        <Language />
        <Link to="/login">{t("signIn")}</Link>
        <Link className="button" to="/register">
          {t("register")}
        </Link>
      </nav>
    </header>
  );
}
function Landing() {
  return (
    <div className="public">
      <PublicHeader />
      <main>
        <section className="hero">
          <div>
            <small>{t("intro")}</small>
            <h1>{t("headline")}</h1>
            <p>{t("sub")}</p>
            <nav>
              <Link className="button" to="/login">
                {t("signIn")}
              </Link>
              <a href="#how">{t("how")} ↓</a>
            </nav>
          </div>
          <div className="preview">
            <img
              src={"/screens/" + lang + "-dashboard.png"}
              alt={t("preview")}
            />
          </div>
        </section>
        <div className="methods">
          {["entry", "CSV", "EXCEL", "API"].map((k) => (
            <b key={k}>{t(k)}</b>
          ))}
        </div>
        <section id="how">
          <h2>{t("how")}</h2>
          <div className="steps">
            {["connect", "check", "compare"].map((k, i) => (
              <article key={k}>
                <small>
                  {
                    [
                      <Waypoints key="1" />,
                      <SquareCheck key="2" />,
                      <ChartNoAxesCombined key="3" />,
                    ][i]
                  }{" "}
                  0{i + 1}
                </small>
                <h3>{t(k)}</h3>
                <p>{t(k + "Body")}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="showcase">
          <img
            src={"/screens/" + lang + "-reports.png"}
            loading="lazy"
            alt={t("reports")}
          />
          <div>
            <FileChartColumn />
            <h2>{t("insight")}</h2>
            <p>{t("insightBody")}</p>
            <Layers />
            <h3>{t("structure")}</h3>
            <p>{t("scopeBody")}</p>
          </div>
        </section>
        <section className="secure">
          <LockKeyhole />
          <div>
            <h2>{t("security")}</h2>
            <p>{t("securityBody")}</p>
          </div>
          <Link className="button" to="/register">
            {t("register")}
          </Link>
        </section>
      </main>
      <footer>
        <Brand />
        {t("intro")}
      </footer>
    </div>
  );
}

function Login({ register = false }: { register?: boolean }) {
  const go = useNavigate();
  return (
    <div className="public">
      <PublicHeader />
      <main className="auth">
        <article>
          <small>CBM · {t("intro")}</small>
          <h2>{t(register ? "register" : "signIn")}</h2>
          {register && <p>{t("help")}</p>}
          <Form
            label={register ? "register" : "signIn"}
            submit={async (data) => {
              try {
                await api(
                  register ? "accounts/register" : "auth/login",
                  Object.fromEntries(data),
                );
                if (!register)
                  localStorage.setItem("cbm.session", crypto.randomUUID());
                go(register ? "/login" : "/app", { replace: true });
              } catch (e) {
                if (e instanceof ApiError && e.status === 401)
                  throw Error(t("wrong"));
                throw e;
              }
            }}
          >
            {register ? (
              <>
                <Field name="name" />
                <Field name="token" max={3000} />
              </>
            ) : (
              <Field name="email" type="email" max={255} />
            )}
            <label>
              {t("password")}
              <input
                type="password"
                name="password"
                required
                minLength={register ? 12 : 1}
                maxLength={256}
                autoComplete={register ? "new-password" : "current-password"}
              />
              {register && <small>{t("passwordHelp")}</small>}
            </label>
          </Form>
        </article>
      </main>
    </div>
  );
}

function Workspace() {
  const route = useLocation();
  const me = useData<Account>("auth/me");
  const [version, refresh] = useState(0);

  const { page = "dashboard", scope, id } = useParams();
  const tree = useData<Tree>("workspace?v=" + version);
  const [collapsed, toggle] = useState(false),
    [drawer, open] = useState(false);
  const [error, setError] = useState("");
  if (!me.value || !tree.value)
    return <Notice error={me.error || tree.error} />;
  const a = me.value,
    d = tree.value;
  setZone(d.zone);
  const admin = a.role === "ADMIN",
    manage = admin || a.role === "COMPANY_MANAGER";
  const groups = [
    [
      "home",
      [
        ["dashboard", LayoutDashboard],
        ["reports", ChartNoAxesCombined],
      ],
    ],
    [
      "operations",
      [
        ["entry", PenLine],
        ["imports", RefreshCw],
        ["logs", History],
      ],
    ],
    [
      "admin",
      [
        ["manage", Building2],
        ["users", Users],
        ["products", Package],
        ["source", Database],
        ["audit", ShieldCheck],
      ],
    ],
  ] as const;
  const pages = [
    "dashboard",
    "reports",
    "entry",
    "profile",
    "imports",
    "logs",
    ...(a.role !== "ACCOUNTANT" ? ["users", "audit"] : []),
    ...(manage ? ["manage", "products", "source"] : []),
  ];
  const branch = d.branches.find(
    (b) => b.branchId === (scope === "branch" ? Number(id) : a.branchId),
  );
  const unit = d.units.find(
    (u) =>
      u.businessUnitId ===
      (scope === "unit" ? Number(id) : branch?.businessUnitId),
  );
  const company = d.companies.find(
    (c) =>
      c.companyId ===
      (scope === "company" ? Number(id) : (unit?.companyId ?? a.companyId)),
  );
  const denied =
    !pages.includes(page) ||
    (!!scope &&
      (!id ||
        !/^[1-9][0-9]*$/.test(id) ||
        ["users", "audit", "profile"].includes(page) ||
        !(scope === "company"
          ? company
          : scope === "unit"
            ? unit
            : scope === "branch"
              ? branch
              : null)));
  const suffix = scope ? "/" + scope + "/" + id : "";
  const path = (k: string) => "/app/" + k;
  const reload = () => refresh((v) => v + 1);
  const visible = d.branches.filter((b) =>
    branch
      ? b === branch
      : unit
        ? b.businessUnitId === unit.businessUnitId
        : company
          ? d.units.some(
              (u) =>
                u.companyId === company.companyId &&
                u.businessUnitId === b.businessUnitId,
            )
          : true,
  );
  const branchLink = (b: Tree["branches"][number]) => (
    <Link
      key={b.branchId}
      aria-current={b === branch ? "page" : undefined}
      to={"/app/dashboard/branch/" + b.branchId}
    >
      <Store size={15} />
      <bdi>{b.name}</bdi>
    </Link>
  );
  return (
    <div
      className={
        "shell" + (collapsed ? " collapsed" : "") + (drawer ? " drawer" : "")
      }
    >
      {drawer && (
        <button
          className="scrim"
          onClick={() => open(false)}
          aria-label={t("menu")}
        />
      )}
      <aside
        onClick={(e) => {
          if ((e.target as Element).closest("a")) open(false);
        }}
      >
        <Brand inside />
        <div className="sideScroll">
          {groups.map(([name, items]) => {
            const list = items.filter(([k]) => pages.includes(k));
            return list.length ? (
              <nav key={name}>
                <small>{t(name)}</small>
                {list.map(([k, Icon]) => (
                  <Link
                    key={k}
                    title={t(k)}
                    aria-current={k === page ? "page" : undefined}
                    to={path(k)}
                  >
                    <Icon size={18} />
                    <span>{t(k)}</span>
                  </Link>
                ))}
              </nav>
            ) : null;
          })}
          <div className="tree">
            <small>{t("structure")}</small>
            {manage
              ? d.companies.map((c) => (
                  <details
                    key={c.companyId}
                    open={c === company || d.companies.length === 1}
                  >
                    <summary>
                      <Link
                        aria-current={
                          c === company && !unit ? "page" : undefined
                        }
                        to={"/app/dashboard/company/" + c.companyId}
                      >
                        <Building2 size={16} />
                        {c.name}
                      </Link>
                    </summary>
                    {d.units
                      .filter((u) => u.companyId === c.companyId)
                      .map((u) => (
                        <details key={u.businessUnitId} open={u === unit}>
                          <summary>
                            <Link
                              aria-current={
                                u === unit && !branch ? "page" : undefined
                              }
                              to={"/app/dashboard/unit/" + u.businessUnitId}
                            >
                              <Network size={15} />
                              {u.name}
                            </Link>
                          </summary>
                          {d.branches
                            .filter(
                              (b) => b.businessUnitId === u.businessUnitId,
                            )
                            .map(branchLink)}
                        </details>
                      ))}
                  </details>
                ))
              : d.branches.map(branchLink)}
          </div>
        </div>
        <Link className="identity" to="/app/profile" title={t("profile")}>
          <b>{a.name[0]}</b>
          <span>
            <bdi>{a.name}</bdi>
            <small>{t(a.role)}</small>
          </span>
        </Link>
      </aside>
      <main>
        <header>
          <button
            aria-label={t("menu")}
            className="plain icon"
            onClick={() =>
              matchMedia("(max-width: 860px)").matches
                ? open(!drawer)
                : toggle(!collapsed)
            }
          >
            <PanelLeft size={20} />
          </button>
          <Link className="overview" to="/app">
            {t("home")}
          </Link>
          <nav>
            <Language />
            <button
              className="plain"
              onClick={async () => {
                try {
                  await api("auth/logout", {});
                  localStorage.setItem("cbm.session", crypto.randomUUID());
                  location.replace("/login");
                } catch {
                  setError(t("offline"));
                }
              }}
            >
              <LogOut size={16} />
              {t("signOut")}
            </button>
          </nav>
        </header>
        {error && <Notice error={error} />}
        {denied ? (
          <Notice error={t("denied")} />
        ) : (
          <section
            key={route.key}
            className={page === "dashboard" ? "dashboard" : undefined}
          >
            <small>
              {company ? (
                <Link to={"/app/dashboard/company/" + company.companyId}>
                  {company.name}
                </Link>
              ) : (
                !branch && t("home")
              )}
              {unit && (
                <>
                  {" "}
                  /{" "}
                  <Link to={"/app/dashboard/unit/" + unit.businessUnitId}>
                    {unit.name}
                  </Link>
                </>
              )}
              {branch && (
                <>
                  {unit ? " / " : ""}
                  <bdi>{branch.name}</bdi>
                </>
              )}
            </small>
            <div className="title">
              <h2>
                {page === "dashboard" && a.role === "ACCOUNTANT"
                  ? t("ACCOUNTANT") + " · "
                  : ""}
                {t(page)}
              </h2>
              {page === "dashboard" && (
                <Link className="plain button" to={path("reports") + suffix}>
                  {t("reports")}
                  <ArrowUpRight size={16} />
                </Link>
              )}
            </div>
            {page === "profile" ? (
              <article className="profile">
                <dl>
                  <dt>{t("name")}</dt>
                  <dd>
                    <bdi>{a.name}</bdi>
                  </dd>
                  <dt>{t("email")}</dt>
                  <dd>
                    <bdi dir="ltr">{a.email}</bdi>
                  </dd>
                  <dt>{t("role")}</dt>
                  <dd>{t(a.role)}</dd>
                  <dt>{t("scope")}</dt>
                  <dd>
                    {admin ? (
                      t("allCompanies")
                    ) : (
                      <bdi>{company?.name ?? branch?.name ?? "—"}</bdi>
                    )}
                  </dd>
                  <dt>{t("timezone")}</dt>
                  <dd>
                    <bdi dir="ltr">{d.zone}</bdi>
                  </dd>
                </dl>
              </article>
            ) : page === "users" || page === "audit" ? (
              <Directory tree={d} account={a} audit={page === "audit"} />
            ) : ["manage", "products", "source"].includes(page) ? (
              <CompaniesPage
                section={page}
                tree={d}
                admin={admin}
                reload={reload}
                initial={{ company, unit, branch }}
              />
            ) : page === "entry" ? (
              <Entry tree={d} branches={visible} />
            ) : page === "imports" ? (
              <Imports reload={reload} tree={d} branches={visible} />
            ) : (
              <Reports
                tree={d}
                account={a}
                page={page}
                scope={scope}
                id={id}
                branches={visible}
              />
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Login register />} />
        <Route path="/app/:page?/:scope?/:id?" element={<Workspace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
