import { expect, test } from "@playwright/test";

test("non-college email is rejected on the login form", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel(/college email/i).fill("someone@gmail.com");
  await page.getByRole("button", { name: /send code/i }).click();
  await expect(page.getByText(/college email/i).last()).toBeVisible();
});

test("signed-out users are redirected to login", async ({ page }) => {
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/login/);
});
