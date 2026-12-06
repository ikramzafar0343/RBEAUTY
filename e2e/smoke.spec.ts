import { expect, test } from "@playwright/test";

/**
 * Storefront / admin smoke — reachability only (no visual/design assertions).
 * Needs a running stack at APP_URL (default http://127.0.0.1:3000).
 * Skips cleanly when the stack is down so local/CI without services stays green.
 */
async function requireStack(request: { get: (url: string) => Promise<{ ok: () => boolean }> }) {
  try {
    const response = await request.get("/");
    if (!response.ok()) {
      test.skip(true, `Storefront not healthy (status). Start with npm run dev.`);
    }
  } catch {
    test.skip(true, "Storefront not reachable. Start with npm run dev or Compose.");
  }
}

test.describe("storefront smoke", () => {
  test.beforeEach(async ({ request }) => {
    await requireStack(request);
  });

  test("home loads brand and primary shop CTA", async ({ page }) => {
    const response = await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole("heading", { name: /RBEAUTY/i }).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole("link", { name: /Shop the Collection/i }).first()).toBeVisible();
  });

  test("collections all page responds", async ({ page }) => {
    const response = await page.goto("/collections/all", { waitUntil: "domcontentloaded" });
    expect(response?.ok()).toBeTruthy();
    await expect(page.locator("body")).toBeVisible();
  });

  test("checkout route is reachable", async ({ page }) => {
    const response = await page.goto("/checkout", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBeLessThan(500);
    await expect(page.locator("body")).toBeVisible();
  });
});

test.describe("admin smoke", () => {
  test.beforeEach(async ({ request }) => {
    await requireStack(request);
  });

  test("admin login page loads", async ({ page }) => {
    const response = await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole("textbox").first()).toBeVisible({ timeout: 15_000 });
  });
});
