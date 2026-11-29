import { expect, test } from "@playwright/test";

const PAGES = ["/", "/pricing", "/security", "/changelog", "/legal/privacy", "/legal/terms", "/legal/dpa", "/legal/subprocessors", "/login", "/signup", "/forgot-password"];

for (const path of PAGES) {
  test(`${path} renders without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("security headers are set", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});

test("token routes never leak the URL via Referer", async ({ request }) => {
  const res = await request.get("/unsubscribe/0123456789abcdef0123456789abcdef");
  expect(res.headers()["referrer-policy"]).toBe("no-referrer");
});

test("app routes require sign-in", async ({ page }) => {
  await page.goto("/app/meetings");
  await expect(page).toHaveURL(/\/login\?next=%2Fapp/);
});

test("portal routes require sign-in", async ({ page }) => {
  await page.goto("/p/some-agency/some-client");
  await expect(page).toHaveURL(/\/login/);
});

test("cron endpoints reject missing or wrong secrets", async ({ request }) => {
  expect((await request.post("/api/cron/hourly")).status()).toBe(401);
  expect((await request.post("/api/cron/hourly", { headers: { authorization: "Bearer wrong-secret-value" } })).status()).toBe(401);
});

test("webhooks reject unknown providers and tokens", async ({ request }) => {
  expect((await request.post("/api/webhooks/notaprovider/abc", { data: {} })).status()).toBe(404);
  expect((await request.post(`/api/webhooks/calcom/${"0".repeat(32)}`, { data: {} })).status()).toBe(404);
});

test("invoice files need auth or a valid share token", async ({ request }) => {
  const res = await request.get("/api/invoices/00000000-0000-4000-8000-000000000000/pdf", { maxRedirects: 0 });
  expect([401, 403, 404]).toContain(res.status());
});

test("one-click unsubscribe ignores unknown tokens", async ({ request }) => {
  expect((await request.post("/api/unsubscribe/0123456789abcdef0123456789abcdef?list=weekly_digest")).status()).toBe(404);
});

test("unsubscribe page asks before acting (safe for link scanners)", async ({ page }) => {
  await page.goto("/unsubscribe/0123456789abcdef0123456789abcdef?list=weekly_digest");
  await expect(page.getByRole("heading", { name: /Unsubscribe from weekly digests/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unsubscribe" })).toBeVisible();
});

test("verification links with bad tokens fail safely", async ({ page }) => {
  const res = await page.goto("/v/not-a-real-token");
  expect(res?.status()).toBeLessThan(500);
  await expect(page.locator("body")).not.toContainText("Qualified");
});
