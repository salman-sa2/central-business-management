import { test, expect, type Page } from "@playwright/test";
test.use({
  baseURL: "http://localhost:5187",
  channel: "chrome",
  locale: "en-US",
});
async function login(page: Page, email: string) {
  expect((await page.request.get("/api/local-test")).status()).toBe(204);
  await page.goto("/login");
  await page.locator("[name=email]").fill(email);
  await page.locator("[name=password]").fill(process.env.CBM_TEST_PASSWORD!);
  await page.locator("form button").click();
  await expect(page.locator(".cards")).toBeVisible();
}
test("accountant scope and localized entry", async ({ page }) => {
  await login(page, "accountant.izmir@example.test");
  await expect(page.locator("aside")).not.toContainText("Management");
  await page.locator('aside a[href="/app/imports"]').click();
  await expect(page.locator("section > .title h2")).toHaveText("Import & sync");
  await expect(page.locator('section a[href*="/source"]')).toHaveCount(0);
  await page.locator('aside a[href="/app/logs"]').click();
  await expect(page.locator("section > .title h2")).toHaveText(
    "Import history",
  );
  await expect(page.locator("select[name=source]")).toBeVisible();
  await expect(page.locator("select[name=branch]")).toHaveCount(0);
  for (const route of ["users", "source", "manage", "products", "audit"]) {
    await expect(
      page.locator('aside a[href="/app/' + route + '"]'),
    ).toHaveCount(0);
    await page.goto("/app/" + route);
    await expect(page.getByText("Access denied")).toBeVisible();
  }
  await page.goto("/app/profile");
  await expect(page.locator(".profile dt")).toHaveText([
    "Name",
    "Email",
    "Role",
    "Scope",
    "Time zone",
  ]);
  await expect(page.locator(".profile dd").nth(3)).toContainText("İzmir");
  await expect(page.locator(".profile dd").last()).toHaveText("Asia/Riyadh");
  await expect(page.locator("section")).toContainText(
    "accountant.izmir@example.test",
  );
  await page.goto("/app/entry");
  await page.locator("select[name=type]").selectOption("PURCHASE");
  await page.locator("input[name=amount]").fill("١٢٫٣٥");
  await page.locator("textarea").fill("الرياض · İstanbul");
  await page.locator("form button").click();
  await expect(page.getByText("Saved")).toBeVisible();
  await page.goto("/app/reports");
  const sameDay = page
    .locator("table")
    .first()
    .locator("tbody tr")
    .filter({ hasText: "الرياض · İstanbul" })
    .first();
  await expect(sameDay.locator("td").nth(8)).toHaveText(
    /^\d{1,2}:\d\d:\d\d\s[AP]M$/,
  );
  await page.goto("/app/entry");
  await page.locator("input[name=date]").fill("2026-04-08");
  await page.locator("select[name=type]").selectOption("EXPENSE");
  await page.locator("input[name=amount]").fill("3.30");
  await page.locator("textarea").fill("Backdated test");
  await page.locator("form button").click();
  await expect(page.getByText("Saved")).toBeVisible();
  await page.goto("/app/reports");
  await page.locator("input[name=q]").fill("Backdated test");
  await page
    .locator(
      "form.filters button[type=submit], form.filters button:not([type])",
    )
    .first()
    .click();
  const backdated = page
    .locator("table")
    .first()
    .locator("tbody tr")
    .filter({ hasText: "Backdated test" })
    .first();
  await expect(backdated.locator("td").nth(8)).toHaveText(
    /\d+\/\d+\/\d+,?\s+\d+:\d\d:\d\d/,
  );
});
test("branch preview and file validation", async ({ page }) => {
  await login(page, "manager.ankara@example.test");
  await page.goto("/app/users");
  await page.locator("article .title button").click();
  await expect(
    page.locator("form.grid select").first().locator("option"),
  ).toHaveCount(1);
  await page.goto("/app/imports");
  await page
    .locator("input[type=file]")
    .setInputFiles("../samples/invalid.csv");
  await page.getByText("Validate & preview").click();
  await expect(page.getByText(/Unmapped product/)).toBeVisible();
  await expect(page.locator("#confirm")).toHaveCount(0);
  await page.locator("input[type=file]").setInputFiles({
    name: "new.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "id,date,amount\n" + crypto.randomUUID() + ",2026-04-02,75",
    ),
  });
  await page.getByText("Validate & preview").click();
  await page.locator("#confirm").click();
  await expect(page.getByText(/Successful · 1/)).toBeVisible();
});
test("company manager navigates management, no unrelated company", async ({
  page,
}) => {
  await login(page, "manager.nova-demo@example.test");
  await page.goto("/app/manage");
  await expect(page.locator("aside")).not.toContainText("Isolation Lab");
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await expect(page.locator("input[name=productCode]")).toBeVisible();
  await page.getByRole("button", { name: "Users", exact: true }).click();
  await expect(page).toHaveURL(/app\/users/);
  await page.locator("article .title button").click();
  await expect(
    page.locator("select option[value=COMPANY_MANAGER]"),
  ).toHaveCount(0);
});

test("company manager edits an existing REST API source and reopens its settings", async ({
  page,
}) => {
  await login(page, "manager.nova-demo@example.test");
  const tree = await (await page.request.get("/api/workspace")).json();
  const source = tree.sources.find(
    (s: { kind: string; types: string[] }) =>
      s.kind === "API" && s.types.includes("SALE"),
  );
  const url = "/app/source/branch/" + source.branchId;
  await page.goto(url);
  const edit = page
    .getByRole("row")
    .filter({ hasText: source.name })
    .getByRole("button", { name: "Edit" });
  await edit.click();
  await expect(page.locator(".api-settings input[type=checkbox]")).toHaveCount(
    4,
  );
  await page.locator(".api-settings input[value=SALE]").check();
  await page.locator(".api-settings input[value=RETURN]").uncheck();
  await page
    .locator("input[name=endpoint-SALE]")
    .fill("https://provider.example/sales");
  page.once("dialog", (dialog) => dialog.accept());
  const saved = page.waitForResponse((r) =>
    r.url().endsWith("/workspace/sources/" + source.id),
  );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved).status()).toBe(200);
  await page.goto(url);
  await edit.click();
  await expect(page.locator("input[name=endpoint-SALE]")).toHaveValue(
    "https://provider.example/sales",
  );
  await expect(
    page.locator(".api-settings input[value=RETURN]"),
  ).not.toBeChecked();
  const restored = await page.request.post(
    "/api/workspace/sources/" + source.id,
    {
      headers: { "X-CBM": "1" },
      data: { ...source, endpoints: source.endpoints ?? {} },
    },
  );
  expect(restored.status()).toBe(200);
});

test("Arabic report print view, screens, RTL and full dataset", async ({
  page,
}) => {
  await login(page, "manager.nova-demo@example.test");
  await page.evaluate(() => localStorage.setItem("cbm.lang", "ar"));
  await page.goto("/app/reports");
  await expect(page.locator(".cards")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("aside")).not.toBeVisible();
  await expect(page.locator(".filters")).not.toBeVisible();
  await expect(page.locator(".printHead")).toContainText("Nova Group");
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printed =
        document.querySelector(".printHead")?.textContent ?? "";
    };
  });
  const response = page.waitForResponse((r) => r.url().includes("print=true"));
  await page.getByRole("button", { name: "طباعة" }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator("body")).toHaveAttribute(
    "data-printed",
    /Asia\/Riyadh/,
  );
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of [
    "reports",
    "logs",
    "manage",
    "entry",
    "users",
    "audit",
    "products",
    "source",
    "imports",
    "profile",
  ]) {
    await page.goto("/app/" + route);
    await page.locator("section h2").first().waitFor();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      route,
    ).toBeLessThanOrEqual(360);
  }
  for (const lang of ["en", "tr", "ar"]) {
    await page.evaluate((l) => localStorage.setItem("cbm.lang", l), lang);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      lang === "ar" ? "rtl" : "ltr",
    );
    for (const [selector, name] of [
      [".preview img", "dashboard"],
      [".showcase img", "reports"],
    ]) {
      const img = page.locator(selector);
      await img.scrollIntoViewIfNeeded();
      await expect(img).toHaveAttribute(
        "src",
        "/screens/" + lang + "-" + name + ".png",
      );
      await expect
        .poll(() => img.evaluate((x: HTMLImageElement) => x.naturalWidth))
        .toBeGreaterThan(900);
    }
  }
});
