import { expect, test } from "@playwright/test";

test("home renders hero and primary CTA", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /explore projects/i }).first()).toBeVisible();
});

test("unknown certificate shows not-found state", async ({ page }) => {
  await page.goto("/verify/BX-DOES-NOT-EXIST");
  await expect(page.getByText(/not found/i)).toBeVisible();
});
