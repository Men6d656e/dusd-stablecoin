import { expect, test } from "@playwright/test";

test("a missing route renders the not-found page inside the shell", async ({
  page,
}) => {
  await page.goto("/does-not-exist");

  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await expect(page.getByTestId("network-banner")).toContainText(
    /No real money/,
  );
  await expect(
    page.getByRole("link", { name: "Back to dashboard" }),
  ).toBeVisible();
});

test("responses carry the hardening headers and hide the framework banner", async ({
  request,
}) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["x-frame-options"]).toBe("DENY");
  expect(response.headers()["referrer-policy"]).toBe(
    "strict-origin-when-cross-origin",
  );
  expect(response.headers()["x-powered-by"]).toBeUndefined();
});
