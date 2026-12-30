import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RouteError from "./error";
import NotFound from "./not-found";

afterEach(cleanup);

describe("RouteError", () => {
  it("shows the error message and calls reset on retry", () => {
    const reset = vi.fn();
    render(<RouteError error={new Error("rpc down")} reset={reset} />);
    expect(screen.getByTestId("route-error-message").textContent).toBe(
      "rpc down",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("falls back to a generic message for an empty error", () => {
    render(<RouteError error={new Error("")} reset={vi.fn()} />);
    expect(screen.getByTestId("route-error-message").textContent).toMatch(
      /could not be rendered/,
    );
  });
});

describe("NotFound", () => {
  it("explains the missing route and links back to the dashboard", () => {
    render(<NotFound />);
    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).not.toBeNull();
    expect(
      screen
        .getByRole("link", { name: "Back to dashboard" })
        .getAttribute("href"),
    ).toBe("/dashboard");
  });
});
