import { useState } from "react";
import { api, type Account, type Tree } from "./api";
import { t, stamp } from "./i18n";
import {
  Active,
  Badge,
  Field,
  Form,
  Notice,
  Options,
  Pager,
  Table,
} from "./ui";
import { useData } from "./useData";

type Person = Account & {
  email: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
};
type EventRow = {
  companyId: number | null;
  branchId: number | null;
  action: string;
  entity: string;
  entityId: number | null;
  outcome: string;
  occurredAt: string;
  actor: string;
};
type Props = { account: Account; tree: Tree; audit: boolean };
type List<T> = { count: number; rows: T[] };
export function Directory({ tree, account, audit }: Props) {
  const [search, filter] = useState(""),
    [page, move] = useState(1),
    [version, refresh] = useState(0);
  const [selected, select] = useState<Person | null>();
  const admin = account.role === "ADMIN";
  const roles = [
    "ACCOUNTANT",
    ...(account.role === "BRANCH_MANAGER" ? [] : ["BRANCH_MANAGER"]),
    ...(admin ? ["COMPANY_MANAGER"] : []),
  ];
  const { value, error } = useData<List<Person> | List<EventRow>>(
    (audit ? "accounts/audit?" : "accounts?") +
      search +
      "&page=" +
      page +
      "&v=" +
      version,
  );
  const company = (id: number | null) =>
    tree.companies.find((c) => c.companyId === id)?.name;
  const branch = (id: number | null) =>
    tree.branches.find((b) => b.branchId === id)?.name;
  return (
    <>
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          const params = new URLSearchParams();
          new FormData(e.currentTarget).forEach((v, k) => {
            if (v) params.set(k, String(v));
          });
          filter(params.toString());
          move(1);
          refresh((v) => v + 1);
        }}
      >
        {audit ? (
          <label>
            {t("entity")}
            <select name="entity">
              <option value="">{t("all")}</option>
              <Options
                items={[
                  "entry",
                  "imports",
                  "users",
                  "products",
                  "source",
                  "mapping",
                  "company",
                  "unit",
                  "branch",
                ]}
              />
            </select>
          </label>
        ) : (
          <>
            <label>
              {t("search")}
              <input name="q" dir="auto" maxLength={150} />
            </label>
            <label>
              {t("role")}
              <select name="role">
                <option value="">{t("all")}</option>
                <Options items={admin ? [...roles, "ADMIN"] : roles} />
              </select>
            </label>
          </>
        )}
        {admin && (
          <label>
            {t("company")}
            <select name="company">
              <option value="">{t("all")}</option>
              {tree.companies.map((c) => (
                <option key={c.companyId} value={c.companyId}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!account.branchId && (
          <label>
            {t("branch")}
            <select name="branch">
              <option value="">{t("all")}</option>
              {tree.branches.map((b) => (
                <option key={b.branchId} value={b.branchId}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button>{t("filter")}</button>
      </form>
      {!audit && (
        <article>
          <div className="title">
            <h3>{t(selected ? "details" : "invite")}</h3>
            <button
              className="plain"
              onClick={() => select(selected === undefined ? null : undefined)}
            >
              {t(selected === undefined ? "invite" : "cancel")}
            </button>
          </div>
          {selected !== undefined && (
            <Editor
              key={selected?.userId ?? "new"}
              user={selected}
              tree={tree}
              account={account}
              roles={roles}
              done={() => {
                refresh((v) => v + 1);
                select(undefined);
              }}
            />
          )}
        </article>
      )}
      {!value ? (
        <Notice error={error} />
      ) : (
        <article>
          {audit ? (
            <Table
              headers={[
                "created",
                "actor",
                "action",
                "entity",
                ...(tree.companies.length ? ["company"] : []),
                "branch",
                "status",
              ]}
              rows={(value.rows as EventRow[]).map((x) => [
                stamp(x.occurredAt),
                x.actor,
                t(x.action),
                t(x.entity) + (x.entityId ? " #" + x.entityId : ""),
                ...(tree.companies.length ? [company(x.companyId)] : []),
                branch(x.branchId),
                <Badge key="status" value={x.outcome} />,
              ])}
            />
          ) : (
            <Table
              headers={[
                "name",
                "email",
                "role",
                ...(tree.companies.length ? ["company"] : []),
                "branch",
                "status",
                "created",
                "details",
              ]}
              rows={(value.rows as Person[]).map((u) => [
                u.name,
                u.email,
                t(u.role),
                ...(tree.companies.length ? [company(u.companyId)] : []),
                branch(u.branchId),
                <Badge
                  key="status"
                  value={u.isActive ? "active" : "inactive"}
                />,
                stamp(u.createdAt),
                <button
                  key="edit"
                  className="plain"
                  onClick={() => {
                    select(u);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  {t("details")}
                </button>,
              ])}
            />
          )}
          <Pager n={page} count={value.count} move={move} />
        </article>
      )}
    </>
  );
}

function Editor({
  user,
  account,
  roles,
  tree,
  done,
}: {
  user: Person | null;
  account: Account;
  roles: string[];
  tree: Tree;
  done: () => void;
}) {
  const [role, setRole] = useState(user?.role ?? roles[0]),
    [cid, company] = useState(user?.companyId ?? account.companyId ?? 0);
  const [token, show] = useState("");
  const branches = tree.branches.filter(
    (b) =>
      b.enabled &&
      (account.branchId === b.branchId ||
        tree.units.some(
          (u) => u.businessUnitId === b.businessUnitId && u.companyId === cid,
        )),
  );
  const readOnly =
    user && (user.role === "ADMIN" || user.userId === account.userId);
  if (token)
    return (
      <label>
        {t("invited")}
        <small>{t("token")}</small>
        <textarea
          readOnly
          dir="ltr"
          value={token}
          onFocus={(e) => e.target.select()}
        />
      </label>
    );
  return (
    <>
      {user && (
        <p>
          <bdi>{user.name}</bdi> · <bdi>{user.email}</bdi> · {t(user.role)} ·{" "}
          {t("updated")}: <bdi>{stamp(user.updatedAt)}</bdi>
        </p>
      )}
      {!readOnly && (
        <Form
          label={user ? "save" : "invite"}
          submit={async (f) => {
            const assignment = {
              companyId: cid,
              branchId:
                role === "COMPANY_MANAGER" ? null : Number(f.get("branch")),
              role,
            };
            if (user) {
              if (!confirm(t("proceed"))) throw Error(t("cancel"));
              await api(
                "accounts/" + user.userId,
                {
                  ...assignment,
                  name: f.get("name"),
                  isActive: f.has("active"),
                },
                "PUT",
              );
              done();
            } else
              show(
                (
                  await api<{ token: string }>("accounts/invite", {
                    ...assignment,
                    email: f.get("email"),
                  })
                ).token,
              );
          }}
        >
          {user ? (
            <Field name="name" value={user.name} />
          ) : (
            <Field name="email" type="email" max={255} />
          )}
          <label>
            {t("role")}
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <Options items={roles} />
            </select>
          </label>
          {account.role === "ADMIN" && (
            <label>
              {t("company")}
              <select
                required
                value={cid || ""}
                onChange={(e) => company(+e.target.value)}
              >
                <option value="">{t("choose")}</option>
                {tree.companies
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <option value={c.companyId} key={c.companyId}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {role !== "COMPANY_MANAGER" && (
            <label>
              {t("branch")}
              <select
                key={cid}
                name="branch"
                required
                defaultValue={user?.branchId ?? account.branchId ?? ""}
              >
                <option value="">{t("selectBranch")}</option>
                {branches.map((b) => (
                  <option value={b.branchId} key={b.branchId}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {user && <Active value={user.isActive} />}
        </Form>
      )}
    </>
  );
}
