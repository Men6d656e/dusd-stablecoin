import { expect, test } from "@playwright/test";

test("the transparency route lists what is real and what is simulated", async ({
  page,
}) => {
  await page.goto("/transparency");

  await expect(
    page.getByRole("heading", { name: "Transparency" }),
  ).toBeVisible();
  await expect(page.getByText("Real vs simulated")).toBeVisible();
  await expect(page.getByText(/Not audited, not licensed/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Transparency" })).toBeVisible();
  await expect(page.getByText("MintRedeemController")).toBeVisible();
});
