import { expect, test } from "@playwright/test";

test("health endpoint responds", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBeTruthy();
  expect(await res.json()).toMatchObject({ ok: true, service: "heldproof" });
});

test("home page renders the brand", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Heldproof/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
