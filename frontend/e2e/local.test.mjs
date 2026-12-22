import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

// Sadece yerel, ayrı test sunucusuyla kullanılır. Üretim adresi kabul edilmez.
const base = "http://127.0.0.1:5218/api/";
const password = process.env.CBM_TEST_PASSWORD;
assert.ok(password);
async function call(
  cookie,
  path,
  body,
  status = 200,
  method = body ? "POST" : "GET",
) {
  const file = body instanceof FormData;
  const r = await fetch(base + path, {
    headers: {
      cookie,
      "X-CBM": "1",
      ...(!file && body ? { "Content-Type": "application/json" } : {}),
    },
    method,
    body: file ? body : body ? JSON.stringify(body) : undefined,
  });
  if (r.status !== status)
    assert.fail(path + " expected " + status + " got " + r.status);
  if (path === "auth/login") return r.headers.get("set-cookie").split(";")[0];
  if (status >= 400 || status === 204) return;
  if (path.includes("format=")) return Buffer.from(await r.arrayBuffer());
  return r.json();
}
const login = (email) => call("", "auth/login", { email, password }, 204);
await call("", "local-test", undefined, 204);
const admin = await login("admin.nova@example.test");
const tree = await call(admin, "workspace");
const nova = tree.companies.find((c) => c.name === "Nova Group");
const lab = tree.companies.find((c) => c.name === "Isolation Lab");
const foreign = tree.branches.find((b) => b.name === "Test Branch");
const izmir = tree.branches.find((b) => b.city === "İzmir");
const api = tree.sources.find((s) => s.kind === "API");
const file = tree.sources.find((s) => s.kind === "FILE");
const legacyMock = process.env.CBM_LEGACY_MOCK === "1";

if (legacyMock) {
  test("legacy mock sales block preview and confirmation without rewriting history", async () => {
    const path = "reports?source=" + api.id + "&kind=SALE";
    const before = await call(admin, path);
    assert.deepEqual(before.rows.map((row) => row.externalId).sort(), [
      "E-101",
      "E-102",
    ]);
    assert.ok(before.rows.every((row) => row.actor === null));
    const form = new FormData();
    form.set("sourceId", api.id);
    form.set("type", "SALE");
    const preview = await call(admin, "imports", form);
    assert.ok(preview.digest);
    form.set("confirm", preview.digest);
    const result = await call(admin, "imports", form);
    for (const response of [preview, result]) {
      assert.equal(response.imported, undefined);
      assert.deepEqual(
        response.issues.map((issue) => [
          issue.row,
          issue.code,
          issue.reference,
        ]),
        [0, 1].map((i) => [i + 2, "duplicate", api.branchId + "-SALE-" + i]),
      );
    }
    assert.deepEqual((await call(admin, path)).rows, before.rows);
  });
}

test("company isolation, grant limits, manager activation and invalidation", async () => {
  const manager = await login("manager.nova-demo@example.test");
  assert.equal((await call(manager, "workspace")).companies.length, 1);
  await call(
    manager,
    "reports?company=" + lab.companyId + "&format=xlsx",
    null,
    403,
  );
  await call(manager, "companies/" + lab.companyId, null, 403);
  const email = randomUUID() + "@example.test";
  const invite = {
    email,
    role: "BRANCH_MANAGER",
    companyId: nova.companyId,
    branchId: file.branchId,
  };
  await call(manager, "accounts/invite", { ...invite, role: "ADMIN" }, 403);
  await call(
    manager,
    "accounts/invite",
    { ...invite, branchId: foreign.branchId },
    403,
  );
  const { token } = await call(manager, "accounts/invite", invite);
  const registration = { token, name: "Şube مدير", password, role: "ADMIN" };
  await call("", "accounts/register", registration, 204);
  await call("", "accounts/register", registration, 409);
  const branch = await login(email);
  const me = await call(branch, "auth/me");
  assert.equal(me.role, "BRANCH_MANAGER");
  assert.equal((await call(branch, "workspace")).branches.length, 1);
  await call(branch, "reports?branch=" + izmir.branchId, null, 403);
  assert.ok(
    (await call(branch, "accounts")).every(
      (u) => u.branchId === file.branchId && u.role === "ACCOUNTANT",
    ),
  );
  await call(branch, "accounts/invite", invite, 403);
  const accountantEmail = randomUUID() + "@example.test";
  const accInvite = { ...invite, email: accountantEmail, role: "ACCOUNTANT" };
  const ticket = await call(branch, "accounts/invite", accInvite);
  await call(
    "",
    "accounts/register",
    { token: ticket.token, password, name: "Denetim" },
    204,
  );
  const allowed = await call(branch, "accounts?page=1&q=" + accountantEmail);
  assert.equal(allowed.count, 1);
  const subordinate = allowed.rows[0];
  assert.equal(subordinate.passwordHash, undefined);
  await call(
    branch,
    "accounts/" + subordinate.userId,
    { ...subordinate, role: "BRANCH_MANAGER" },
    403,
    "PUT",
  );
  await call(
    branch,
    "accounts/" + subordinate.userId,
    { ...subordinate, branchId: izmir.branchId },
    403,
    "PUT",
  );
  await call(
    branch,
    "accounts/" + subordinate.userId,
    { ...subordinate, isActive: false },
    204,
    "PUT",
  );
  const history = await call(branch, "accounts/audit?page=1");
  assert.ok(
    history.rows.some((e) => e.action === "accept" && e.actor === "Denetim"),
  );
  assert.ok(history.rows.every((e) => e.branchId === file.branchId));
  assert.equal(
    (await call(manager, "accounts/audit?company=" + lab.companyId)).count,
    0,
  );
  await call(
    manager,
    "accounts/" + subordinate.userId,
    { ...subordinate, role: "BRANCH_MANAGER", branchId: izmir.branchId },
    204,
    "PUT",
  );
  assert.equal(
    (await call(branch, "accounts?page=1&q=" + accountantEmail)).count,
    0,
  );
  const changed = await call(manager, "accounts?page=1&q=" + accountantEmail);
  assert.equal(changed.rows[0].role, "BRANCH_MANAGER");
  assert.equal(changed.rows[0].branchId, izmir.branchId);
  await call(
    manager,
    "accounts/" + subordinate.userId,
    { ...subordinate, role: "COMPANY_MANAGER", branchId: null },
    403,
    "PUT",
  );
  await call(branch, "reports?logs=true");
  await call(
    manager,
    "accounts/" + me.userId,
    { name: me.name, isActive: false, role: me.role },
    204,
    "PUT",
  );
  await call(branch, "auth/me", null, 401);
  await call(
    manager,
    "accounts/" + me.userId,
    { name: me.name, isActive: true, role: me.role },
    204,
    "PUT",
  );
  await call(branch, "auth/me", null, 401);
});
test("accountant ledger, void, duplicate, CSRF and logout", async () => {
  const accountant = await login("accountant.izmir@example.test");
  const workspace = await call(accountant, "workspace");
  assert.equal(workspace.branches.length, 1);
  assert.ok(workspace.sources.every((s) => s.branchId === izmir.branchId));
  await call(
    accountant,
    "reports?branch=" + foreign.branchId + "&format=csv",
    null,
    403,
  );
  await call(accountant, "reports?logs=true");
  await call(accountant, "accounts?page=1", null, 403);
  await call(accountant, "accounts/audit", null, 403);
  await call(accountant, "imports/" + api.id + "/test", {}, 403);
  const path = "branches/" + izmir.branchId + "/financial-records";
  const entry = {
    amount: 12.35,
    recordType: "EXPENSE",
    recordDate: "2026-04-07",
    notes: "نقل İzmir " + randomUUID(),
    requestId: randomUUID(),
  };
  const item = await call(accountant, path, entry, 201);
  await call(accountant, path, entry, 409);
  const me = await call(accountant, "auth/me");
  assert.equal(item.createdBy, me.userId);
  const attributed = await call(
    accountant,
    "reports?actor=" + me.userId + "&q=" + encodeURIComponent(entry.notes),
  );
  assert.equal(attributed.rows[0].actor, me.name);
  assert.match(attributed.rows[0].created, /Z$/);
  assert.equal(attributed.rows[0].day, entry.recordDate);
  const search = "reports?q=" + encodeURIComponent(entry.notes);
  assert.equal((await call(accountant, search)).totals.balance, -12.35);
  assert.ok(
    (await call(accountant, search + "&format=csv&lang=ar"))
      .toString()
      .includes(entry.notes),
  );
  assert.equal(
    (await call(accountant, search + "&format=xlsx")).subarray(0, 2).toString(),
    "PK",
  );
  await call(
    accountant,
    path + "/" + item.financialRecordId + "/void",
    { reason: "Test" },
    204,
  );
  assert.equal((await call(accountant, search)).count, 0);
  assert.equal(
    (
      await fetch(base + "auth/logout", {
        method: "POST",
        headers: { cookie: accountant },
      })
    ).status,
    403,
  );
  await call(accountant, "auth/logout", {}, 204);
  await call(accountant, "auth/me", null, 401);
});
for (const [name, type] of [
  ["furniture.csv", "SALE"],
  ["expenses.xlsx", "EXPENSE"],
  ["expenses.csv", "EXPENSE"],
  ["invalid.csv", "SALE"],
  ["api", "SALE"],
]) {
  test("preview and replay " + name, async () => {
    const source = name === "api" ? api : file;
    if (name === "api")
      await call(admin, "imports/" + source.id + "/test", {}, 204);
    const form = new FormData();
    form.set("type", type);
    form.set("sourceId", source.id);
    if (name !== "api")
      form.set("file", new Blob([readFileSync("../samples/" + name)]), name);
    const preview = await call(admin, "imports", form);
    if (name === "invalid.csv") {
      assert.ok(preview.issues.some((i) => i.code === "unknown"));
      return;
    }
    if (!preview.issues?.some((i) => i.code === "duplicate")) {
      assert.deepEqual(preview.issues, []);
      form.set("confirm", preview.digest);
      const saved = await call(admin, "imports", form);
      assert.equal(saved.imported, preview.total, JSON.stringify(saved.issues));
      form.delete("confirm");
    }
    assert.ok(
      (await call(admin, "imports", form)).issues.some(
        (i) => i.code === "duplicate",
      ),
    );
    const report = await call(admin, "reports?source=" + source.id);
    assert.ok(report.count > 0);
    if (name === "api")
      assert.equal(
        report.totals.sale,
        3860.5 + ((source.branchId - 1) % 97) * 5,
      );
    if (name === "furniture.csv") assert.equal(report.totals.sale, 791);
  });
}
test("logs, registration and tenant-scoped management", async () => {
  const logs = await call(admin, "reports?logs=true");
  assert.ok(logs.rows.some((l) => l.status === "FAILED"));
  assert.ok(logs.rows.some((l) => l.status === "SUCCESS"));
  await call(
    "",
    "accounts/register",
    { token: "invalid", password, name: "test" },
    400,
  );
  const name = "اختبار Şube " + randomUUID();
  const company = await call(admin, "companies", { name }, 201);
  const path = "companies/" + company.companyId + "/business-units";
  const unit = await call(admin, path, { name }, 201);
  const branch = await call(
    admin,
    path + "/" + unit.businessUnitId + "/branches",
    { name },
    201,
  );
  const source = await call(admin, "workspace/sources", {
    name,
    kind: "FILE",
    branchId: branch.branchId,
    types: ["SALE"],
    active: true,
  });
  const product = await call(admin, "workspace/products", {
    unitId: unit.businessUnitId,
    code: "ABC",
    name,
    active: true,
  });
  await call(
    admin,
    "workspace/mappings",
    { sourceId: source, productId: product, code: "XYZ" },
    204,
  );
  await call(
    admin,
    "workspace/mappings",
    { sourceId: file.id, productId: product, code: "XYZ" },
    403,
  );
});
test("concurrent confirmation commits once, changed preview and overlap rejected", async () => {
  const form = new FormData();
  form.set("sourceId", file.id);
  form.set("type", "EXPENSE");
  const id = randomUUID();
  const csv = (amount) =>
    new Blob([
      "id,date,amount,notes\n" + id + ",2026-04-05," + amount + ",شحن Çınar",
    ]);
  form.set("file", csv(18), "race.csv");
  const preview = await call(admin, "imports", form);
  assert.deepEqual(preview.issues, []);
  form.set("confirm", preview.digest);
  form.set("file", csv(25), "race.csv");
  assert.ok(
    (await call(admin, "imports", form)).issues.some(
      (i) => i.code === "changed",
    ),
  );
  form.set("file", csv(18), "race.csv");
  const results = await Promise.all([
    call(admin, "imports", form),
    call(admin, "imports", form),
  ]);
  assert.equal(results.filter((x) => x.imported === 1).length, 1);
  assert.equal(
    results.filter((x) => x.issues?.some((i) => i.code === "duplicate")).length,
    1,
  );
  form.delete("confirm");
  form.set("type", "SALE");
  form.set(
    "file",
    new Blob(["id,date,amount\n" + randomUUID() + ",2026-04-05,15"]),
    "mixed.csv",
  );
  assert.ok(
    (await call(admin, "imports", form)).issues.some(
      (i) => i.code === "overlap",
    ),
  );
});
test("scope filters, Unicode and daily totals", async () => {
  const u = tree.units.find((u) => u.name === "Nova Fashion");
  const branch = await call(
    admin,
    "reports?branch=" + izmir.branchId + "&from=2026-04-05&to=2026-04-05",
  );
  assert.equal(branch.totals.balance, 7110);
  assert.ok(
    (await call(admin, "reports?unit=" + u.businessUnitId)).totals.sale >=
      16550,
  );
  assert.ok((await call(admin, "reports?company=" + nova.companyId)).count > 0);
  const result = await call(
    admin,
    "reports?source=" + file.id + "&q=" + encodeURIComponent("İstanbul"),
  );
  assert.equal(result.count, 2);
  assert.equal(result.totals.expense, 148.95);
});

test("all four mock capabilities, separate branch references, import attribution", async () => {
  const adminMe = await call(admin, "auth/me");
  const feeds = tree.sources.filter((s) => s.kind === "API");
  assert.equal(feeds.length, 2);
  const references = new Set();
  for (const s of feeds) {
    assert.deepEqual(
      new Set(s.types),
      new Set(["SALE", "EXPENSE", "PURCHASE", "RETURN"]),
    );
    for (const type of s.types) {
      await call(admin, "imports/" + s.id + "/test?type=" + type, {}, 204);
      const form = new FormData();
      form.set("sourceId", s.id);
      form.set("type", type);
      const check = await call(admin, "imports", form);
      if (!check.issues.some((i) => i.code === "duplicate")) {
        assert.deepEqual(check.issues, []);
        form.set("confirm", check.digest);
        assert.equal((await call(admin, "imports", form)).imported, 2);
      }
      const report = await call(
        admin,
        "reports?source=" + s.id + "&kind=" + type + "&actor=" + adminMe.userId,
      );
      if (legacyMock && s.id === api.id && type === "SALE") {
        assert.equal(report.count, 0); // Eski satışlara yeni kullanıcı atfetme.
        continue;
      }
      assert.equal(report.count, 2);
      for (const row of report.rows) {
        assert.equal(row.actor, adminMe.name);
        assert.equal(row.branchId, s.branchId);
        assert.ok(!references.has(row.externalId));
        references.add(row.externalId);
      }
    }
    const result = await call(admin, "reports?source=" + s.id);
    const t = result.totals;
    assert.equal(t.balance, t.sale - t.purchase - t.expense - t.return);
    assert.equal(t.netSales, t.sale - t.return);
    assert.equal(
      result.products.reduce((q, p) => q + p.quantity, 0),
      5,
    );
    const history = await call(
      admin,
      "reports?logs=true&status=SUCCESS&source=" + s.id + "&kind=RETURN",
    );
    assert.ok(history.count > 0);
    assert.ok(
      history.rows.every(
        (l) =>
          l.completed && l.actor === adminMe.name && l.recordType === "RETURN",
      ),
    );
    const refreshed = await call(admin, "workspace");
    assert.ok(refreshed.sources.find((x) => x.id === s.id).lastSuccess);
  }
});
test("currency history, actor filter, paging, exports and atomic invalid currency", async () => {
  assert.equal(tree.zone, "Asia/Riyadh");
  const group = await call(
    admin,
    "companies",
    { name: "FX " + randomUUID() },
    201,
  );
  const path = "companies/" + group.companyId;
  const unit = await call(
    admin,
    path + "/business-units",
    { name: "Currency unit" },
    201,
  );
  const b = await call(
    admin,
    path + "/business-units/" + unit.businessUnitId + "/branches",
    { name: "FX" },
    201,
  );
  const source = {
    name: "File",
    kind: "FILE",
    branchId: b.branchId,
    types: ["EXPENSE"],
    active: true,
  };
  const id = await call(admin, "workspace/sources", source);
  const manual = await call(admin, "workspace/sources", {
    ...source,
    kind: "MANUAL",
    name: "Manual",
  });
  const makeEntry = (currency) =>
    call(
      admin,
      "branches/" + b.branchId + "/financial-records",
      {
        recordDate: "2026-04-01",
        recordType: "EXPENSE",
        amount: 3.25,
        dataSourceId: manual,
        currency,
        createdBy: -1,
        requestId: randomUUID(),
      },
      201,
    );
  assert.equal((await makeEntry()).currency, "TRY");
  await call(admin, path, { name: group.name, currency: "XYZ" }, 400, "PUT");
  await call(admin, path, { name: group.name, currency: "SAR" }, 200, "PUT");
  assert.equal((await makeEntry()).currency, "SAR");
  const report = "reports?branch=" + b.branchId;
  const result = await call(admin, report);
  assert.equal(result.currency, "SAR");
  assert.equal(result.count, 1);
  assert.equal(result.balances.length, 2);
  assert.equal(
    (await call(admin, report + "&currency=TRY")).totals.balance,
    -3.25,
  );
  const form = new FormData();
  form.set("type", "EXPENSE");
  form.set("sourceId", id);
  const rows = Array.from(
    { length: 27 },
    (_, i) => "tx" + i + ",2026-04-01,١٢٫٣٥,USD,İzmir حساب",
  );
  const file = () =>
    new Blob([["id,date,amount,currency,notes", ...rows].join("\n")]);
  rows.push("bad,2026-04-01,1,ZZZ,invalid");
  form.set("file", file(), "currency.csv");
  const bad = await call(admin, "imports", form);
  assert.ok(
    bad.issues.some((i) => i.code === "badCurrency" && i.reference === "bad"),
  );
  form.set("confirm", bad.digest);
  await call(admin, "imports", form);
  assert.equal((await call(admin, report + "&currency=USD")).count, 0);
  rows.pop();
  form.delete("confirm");
  form.set("file", file(), "currency.csv");
  const preview = await call(admin, "imports", form);
  assert.deepEqual(preview.issues, []);
  form.set("confirm", preview.digest);
  assert.equal((await call(admin, "imports", form)).imported, 27);
  const usd = report + "&currency=USD";
  const second = await call(admin, usd + "&page=2");
  assert.equal(second.count, 27);
  assert.equal(second.rows.length, 2);
  assert.equal(second.totals.expense, 333.45);
  assert.equal((await call(admin, usd + "&print=true&page=2")).rows.length, 27);
  const csv = (
    await call(admin, usd + "&page=2&format=csv&lang=tr")
  ).toString();
  assert.equal(csv.match(/İzmir حساب/g)?.length, 27);
  assert.ok(
    csv.includes("Gider") && csv.includes("333.45") && !csv.includes("TRY"),
  );
  assert.equal(
    (await call(admin, usd + "&format=xlsx&lang=ar")).subarray(0, 2).toString(),
    "PK",
  );
  await call(admin, report + "&currency=XYZ", null, 400);
  await call(admin, "workspace/sources/" + id, { ...source, active: false });
  assert.equal(
    (await call(admin, "imports", form)).issues[0].code,
    "inactiveSource",
  );
});
test("source-scoped mapping conflicts and reassignment", async () => {
  const original = tree.mappings.find((x) => x.sourceId === file.id);
  const product = tree.products.find((p) => p.id === original.productId);
  const link = {
    sourceId: file.id,
    productId: product.id,
    code: original.code,
  };
  await call(admin, "workspace/mappings", link, 409);
  const code = randomUUID();
  await call(admin, "workspace/mappings", { ...link, code }, 204);
  const replacement = await call(admin, "workspace/products", {
    unitId: product.unitId,
    name: "Alias",
    code,
    active: true,
  });
  const alias = (await call(admin, "workspace")).mappings.find(
    (x) => x.sourceId === file.id && x.code === code,
  );
  await call(
    admin,
    "workspace/mappings/" + alias.id,
    { ...link, code, productId: replacement },
    204,
    "PUT",
  );
  await call(
    admin,
    "workspace/mappings/" + alias.id,
    { ...link, code, sourceId: api.id },
    403,
    "PUT",
  );
  assert.equal(
    (await call(admin, "workspace")).mappings.find((x) => x.id === alias.id)
      .productId,
    replacement,
  );
});

test("branch accountant imports, syncs and reads history without managing sources", async () => {
  const accountant = await login("accountant.izmir@example.test");
  const branchId = izmir.branchId;
  const path = "workspace/sources";
  const source = {
    branchId,
    active: true,
    types: ["EXPENSE"],
    name: "Accountant REST",
    kind: "API",
  };
  await call(accountant, path, source, 403);
  await call(
    accountant,
    "workspace/mappings",
    { sourceId: api.id, productId: tree.products[0].id, code: "SKU" },
    403,
  );
  await call(accountant, "reports?logs=true&source=" + api.id, null, 403);
  await call(accountant, "reports?logs=true&branch=" + api.branchId, null, 403);
  const wrong = new FormData();
  wrong.set("sourceId", api.id);
  wrong.set("type", "EXPENSE");
  await call(accountant, "imports", wrong, 403);
  const manual = "branches/" + branchId + "/financial-records";
  const other = await call(
    admin,
    manual,
    {
      recordDate: "2026-04-04",
      amount: 7,
      recordType: "EXPENSE",
      requestId: randomUUID(),
    },
    201,
  );
  await call(
    accountant,
    manual + "/" + other.financialRecordId + "/void",
    { reason: "Test" },
    404,
  );

  const rest = await call(admin, path, source);
  const edit = path + "/" + rest;
  await call(accountant, edit, source, 403);
  await call(
    admin,
    edit,
    { ...source, endpoints: { EXPENSE: "http://localhost/data" } },
    400,
  );
  const endpoints = { PURCHASE: "https://provider.example/purchases" };
  assert.equal(await call(admin, edit, { ...source, endpoints }), rest);
  const saved = (await call(admin, "workspace")).sources.find(
    (s) => s.id === rest,
  );
  assert.deepEqual(saved.endpoints, endpoints);
  assert.deepEqual(saved.types, ["EXPENSE"]);
  const upload = await call(admin, path, {
    ...source,
    name: "Accountant file",
    kind: "FILE",
  });
  const scoped = await call(accountant, "workspace");
  assert.ok(
    scoped.sources.every(
      (s) => s.branchId === branchId && !s.endpoints && !s.serverTypes,
    ),
  );
  assert.deepEqual(scoped.mappings, []);
  assert.deepEqual(scoped.sources.find((s) => s.id === rest).types, [
    "EXPENSE",
  ]);
  await call(accountant, "imports/" + rest + "/test?type=PURCHASE", {}, 400);
  await call(accountant, "imports/" + rest + "/test?type=EXPENSE", {}, 204);
  for (const format of ["csv", "xlsx", "api"]) {
    const form = new FormData();
    form.set("sourceId", format === "api" ? rest : upload);
    form.set("type", "EXPENSE");
    if (format !== "api") {
      const bytes =
        format === "xlsx"
          ? readFileSync("../samples/expenses.xlsx")
          : "id,date,amount\n" + randomUUID() + ",2026-04-02,75";
      form.set("file", new Blob([bytes]), "accountant." + format);
    }
    const preview = await call(accountant, "imports", form);
    assert.deepEqual(preview.issues, []);
    assert.ok(preview.total > 0);
    form.set("confirm", preview.digest);
    assert.equal(
      (await call(accountant, "imports", form)).imported,
      preview.total,
    );
    if (format === "api") {
      assert.equal(
        await call(admin, edit, { ...source, name: "Edited REST" }),
        rest,
      );
      form.delete("confirm");
    }
    const replay = await call(accountant, "imports", form);
    assert.ok(replay.issues.some((i) => i.code === "duplicate"));
    assert.equal(replay.imported, undefined);
  }
  const history = await call(accountant, "reports?logs=true");
  assert.ok(history.rows.every((row) => row.branchId === branchId));
  for (const kind of ["CSV", "EXCEL", "API"])
    assert.ok(
      history.rows.some((row) => row.kind === kind && row.status === "SUCCESS"),
    );
  assert.equal((await call(accountant, "reports?source=" + rest)).count, 2);
});

test("deactivation blocks writes, keeps old movements and respects company boundaries", async () => {
  const company = await call(
    admin,
    "companies",
    { name: "Archive " + randomUUID(), currency: "EUR" },
    201,
  );
  const root = "companies/" + company.companyId;
  const unit = await call(
    admin,
    root + "/business-units",
    { name: "Archive" },
    201,
  );
  const b = await call(
    admin,
    root + "/business-units/" + unit.businessUnitId + "/branches",
    { name: "Archive" },
    201,
  );
  const id = await call(admin, "workspace/sources", {
    name: "Manual",
    branchId: b.branchId,
    kind: "MANUAL",
    types: ["SALE"],
    active: true,
  });
  const entry = {
    recordDate: "2026-03-01",
    amount: 20,
    recordType: "SALE",
    requestId: randomUUID(),
    dataSourceId: id,
  };
  const path = "branches/" + b.branchId + "/financial-records";
  const sale = await call(admin, path, entry, 201);
  assert.equal(sale.currency, "EUR");
  await call(
    admin,
    "workspace/units/" + unit.businessUnitId,
    { name: "Archive", isActive: false },
    204,
    "PUT",
  );
  await call(admin, path, { ...entry, requestId: randomUUID() }, 403);
  const historical = await call(admin, "reports?company=" + company.companyId);
  assert.equal(historical.totals.sale, 20);
  assert.equal(historical.rows[0].currency, "EUR");
  await call(admin, root, { name: company.name, isActive: false }, 200, "PUT");
  await call(
    admin,
    "accounts/invite",
    {
      role: "COMPANY_MANAGER",
      companyId: company.companyId,
      email: randomUUID() + "@example.test",
    },
    403,
  );
  const audit = await call(
    admin,
    "accounts/audit?company=" + company.companyId,
  );
  assert.ok(
    audit.rows.some(
      (e) =>
        e.entity === "entry" &&
        e.actor &&
        e.entityId === sale.financialRecordId,
    ),
  );
  assert.ok(audit.rows.every((e) => e.companyId === company.companyId));
});
