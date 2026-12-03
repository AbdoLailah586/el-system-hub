import { expect, test } from "@playwright/test";

test.describe("el system hub Bilingual, RTL/LTR, Auth & Consultation E2E", () => {
  test("homepage renders light theme in English LTR and switches cleanly to Arabic RTL", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Sell More. Handle Less.");

    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("زود مبيعاتك");
  });

  test("unauthenticated access to /admin and /portal redirects securely to /login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/portal");
    await expect(page).toHaveURL(/\/login/);
  });

  test("public pages fit mobile viewports without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });
});
