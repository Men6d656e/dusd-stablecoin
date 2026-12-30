import { expect, test } from "@playwright/test";

// Read-only assertion: the mock connector cannot sign a real transfer, so the
// write path is covered by e2e-fork/send.spec.ts on a Base Sepolia fork.
test("the send route explains the transfer and add-to-wallet flow", async ({
  page,
}) => {
  await page.goto("/send");

  await expect(page.getByRole("heading", { name: "Send" })).toBeVisible();
  await expect(page.getByText(/add dUSD to your wallet/i)).toBeVisible();
  await expect(page.getByText(/What happens on-chain/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Send" })).toBeVisible();
});
