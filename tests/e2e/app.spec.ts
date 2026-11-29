import { expect, test, type Page } from "@playwright/test";

/**
 * Signed-in flows. Uses the project's test account (TEST_USER_EMAIL / TEST_USER_PASSWORD from .env.local);
 * skipped when they aren't set. Desktop only: these exercise server behaviour, not layout.
 */
const email = process.env.TEST_USER_EMAIL;
const password = process.env.TEST_USER_PASSWORD;
test.skip(!email || !password, "TEST_USER_EMAIL / TEST_USER_PASSWORD not set");
test.skip(({ isMobile }) => isMobile, "desktop only");
// Generous: a cold dev server compiles each route on first visit.
test.describe.configure({ mode: "serial", timeout: 420_000 });

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email!);
  await page.getByLabel(/password/i).fill(password!);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 90_000 });
}

test("every app page loads for a signed-in agency member", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);
  for (const path of ["/app", "/app/meetings", "/app/clients", "/app/campaigns", "/app/reports", "/app/billing", "/app/integrations", "/app/settings", "/app/settings/team", "/app/settings/profile"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.locator("h1").first(), path).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("signed-in users are not bounced to foreign origins", async ({ page }) => {
  await signIn(page);
  await page.goto("/login?next=//evil.example");
  expect(page.url()).not.toContain("evil.example");
});

test("records from other agencies are not reachable (cross-tenant)", async ({ page, request }) => {
  await signIn(page);
  const foreign = "00000000-0000-4000-8000-000000000000";
  for (const path of [`/app/clients/${foreign}`, `/app/reports/${foreign}`, `/app/billing/invoices/${foreign}`, `/app/integrations/${foreign}`, "/p/not-my-agency/not-my-client"]) {
    // With loading.tsx the response streams, so status can be 200 (Next adds noindex); what matters is
    // that the not-found screen renders and no record data does.
    const res = await page.goto(path);
    expect([200, 404], path).toContain(res?.status());
    await expect(page.getByRole("heading", { name: /couldn.t find that/i }).or(page.getByText(/couldn.t find that/i)).first(), path).toBeVisible();
  }
  const cookies = await page.context().cookies();
  const res = await request.get(`/api/invoices/${foreign}/csv`, { headers: { cookie: cookies.map((c) => `${c.name}=${c.value}`).join("; ") } });
  expect([403, 404]).toContain(res.status());
});
