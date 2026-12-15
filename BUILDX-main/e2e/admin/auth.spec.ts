import { expect, test } from "@playwright/test";

test("admin console requires sign-in", async ({ page }) => {
  await page.goto("/approvals");
  await expect(page).toHaveURL(/\/login/);
});
