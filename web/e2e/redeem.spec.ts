import { expect, test } from "@playwright/test";

// Read-only assertion: the mock connector cannot sign a real approve/redeem, so
// the write path is covered by e2e-fork/redeem.spec.ts on a Base Sepolia fork.
test("the redeem route explains the two-step flow", async ({ page }) => {
  await page.goto("/redeem");

  await expect(page.getByRole("heading", { name: "Redeem" })).toBeVisible();
  await expect(page.getByText(/first transaction approves it/i)).toBeVisible();
  await expect(page.getByText(/What happens on-chain/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Redeem" })).toBeVisible();
});
