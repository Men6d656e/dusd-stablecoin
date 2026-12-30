import { expect, test } from "@playwright/test";

test("the reserves route renders the live reserve cards", async ({ page }) => {
  await page.goto("/reserves");

  await expect(page.getByRole("heading", { name: "Reserves" })).toBeVisible();
  await expect(page.getByText(/What the numbers mean/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Reserves" })).toBeVisible();
  await expect(page.getByTestId("reserves-panel")).toBeVisible();
  // The page reads from the chain without a wallet. On a fresh local chain the
  // grid still renders once the block number arrives.
  await expect(page.getByTestId("reserves-grid")).toBeVisible({
    timeout: 30_000,
  });
});
