import { test, expect } from "@playwright/test";
test.use({
  baseURL: "http://localhost:5187",
  channel: "chrome",
  locale: "en-US",
});
test("CBM public, protected routes, hierarchy and languages", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  expect((await page.request.get("/api/local-test")).status()).toBe(204);
  await page.goto("/app");
  await expect(page).toHaveURL(/login/);
  await page.locator("[name=email]").fill("admin.nova@example.test");
  await page.locator("[name=password]").fill(process.env.CBM_TEST_PASSWORD!);
  await page.locator("form button").click();
  await expect(page.locator(".cards")).toBeVisible();
  await expect(page.locator(".cards article").first()).toHaveClass("balance");
  await expect(page.locator(".cards svg")).toHaveCount(0);
  await expect(page.locator(".cards .balance strong")).toHaveCSS(
    "color",
    "rgb(32, 35, 38)",
  );
  await expect(page.locator(".cards .balance strong")).toHaveText(
    /\d\.\d\d\s[A-Z]{3}$/,
  );
  const sizes = await page
    .locator(".cards strong")
    .evaluateAll((nodes) =>
      nodes.map((node) => parseFloat(getComputedStyle(node).fontSize)),
    );
  expect(sizes[0]).toBeGreaterThan(sizes[1]);
  await page.getByText("Nova Group", { exact: true }).first().click();
  await page.locator("summary a").filter({ hasText: "Nova Fashion" }).click();
  await page
    .locator("details[open] a")
    .filter({ hasText: "İzmir" })
    .first()
    .click();
  await expect(page).toHaveURL(/branch/);
  await page.reload();
  await expect(page.locator(".chart")).toBeVisible();
  await page.setViewportSize({ width: 1380, height: 920 });
  // Menü genel kapsama gider; yalnız bağlam içindeki bağlantı şubeyi korur.
  const scoped = page.url();
  let treeRequests = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/workspace?")) treeRequests++;
  });
  await page.locator("section .title a").first().click();
  await expect(page).toHaveURL(/reports\/branch/);
  await page.locator('aside nav a[href="/app/reports"]').click();
  await expect(page).toHaveURL(/\/app\/reports$/);
  await expect(page.locator("select[name=branch]")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/reports\/branch/);
  await page.goBack();
  await expect(page).toHaveURL(scoped);
  await page.goForward();
  await expect(page).toHaveURL(/reports\/branch/);
  await page.locator("aside .brand").click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.locator(".cards")).toBeVisible();
  expect(treeRequests).toBe(0);
  await page.locator("header .icon").click();
  await expect(page.locator(".shell")).toHaveClass(/collapsed/);
  await page.locator("header .icon").click();
  await page.locator('aside a[href="/app/entry"]').click();
  await expect(page.locator("article select").first()).toHaveValue("");
  await expect(page.locator("[name=amount]")).toHaveCount(0);
  await page.locator("aside .brand").click();
  await page.getByLabel("Language").selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".cards")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const amount of await page.locator(".cards strong").all()) {
    await expect(amount).toHaveCSS("direction", "ltr");
    await expect(amount).toHaveCSS("white-space", "nowrap");
    await expect(amount).toHaveText(/\d\.\d\d\s[A-Z]{3}$/);
    expect(await amount.evaluate((x) => x.scrollWidth <= x.clientWidth)).toBe(
      true,
    );
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.locator("header .icon").click();
  await expect(page.locator("aside")).toBeVisible();
  await page.locator('aside a[href="/app/reports"]').click();
  await expect(page.locator("aside")).not.toBeVisible();
  await expect(page.locator(".cards")).toBeVisible();
  await page.getByLabel("اللغة").selectOption("tr");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await page.getByText("Çıkış yap").click();
  await expect(page).toHaveURL(/login/);
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".preview img")).toHaveJSProperty("complete", true);
  await expect(page.locator(".preview img")).toHaveAttribute(
    "src",
    "/screens/tr-dashboard.png",
  );
  await page.goto("/register");
  await expect(page.locator("[name=token]")).toBeVisible();
  expect(errors).toEqual([]);
});
