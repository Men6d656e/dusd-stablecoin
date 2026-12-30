import { expect, test } from "@playwright/test";

test("the compliance route explains the policy and reads it without a wallet", async ({
  page,
}) => {
  await page.goto("/compliance");

  await expect(page.getByRole("heading", { name: "Compliance" })).toBeVisible();
  await expect(page.getByText(/Compliance explorer/i)).toBeVisible();
  await expect(page.getByText(/The policy, in order/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Compliance" })).toBeVisible();
  await expect(page.getByTestId("compliance-panel")).toBeVisible();
});
