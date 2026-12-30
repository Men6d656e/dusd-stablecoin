import { describe, expect, it } from "vitest";
import {
  collateralForDusd,
  DEFAULT_CONTROLLER_SCALE,
  formatDusdInput,
  isWholeDusd,
  needsApproval,
  parseDusdInput,
  previewBackingRatioBps,
  redeemAmountIssueMessage,
  redeemErrorMessage,
  redeemErrorName,
} from "./redeem";

describe("parseDusdInput", () => {
  it("parses whole and fractional 18-decimal amounts", () => {
    expect(parseDusdInput("100")).toEqual({
      ok: true,
      value: BigInt("100000000000000000000"),
    });
    expect(parseDusdInput("100.5")).toEqual({
      ok: true,
      value: BigInt("100500000000000000000"),
    });
  });

  it("accepts the shorthand forms people type", () => {
    expect(parseDusdInput(".5")).toEqual({
      ok: true,
      value: BigInt("500000000000000000"),
    });
    expect(parseDusdInput("5.")).toEqual({
      ok: true,
      value: BigInt("5000000000000000000"),
    });
  });

  it("rejects empty, malformed, over-precise, and zero amounts", () => {
    expect(parseDusdInput("")).toEqual({ ok: false, issue: "empty" });
    expect(parseDusdInput(".")).toEqual({ ok: false, issue: "invalid" });
    expect(parseDusdInput("1,000")).toEqual({ ok: false, issue: "invalid" });
    expect(parseDusdInput("-1")).toEqual({ ok: false, issue: "invalid" });
    expect(parseDusdInput(`1.${"1".repeat(19)}`)).toEqual({
      ok: false,
      issue: "too-many-decimals",
    });
    expect(parseDusdInput("0")).toEqual({ ok: false, issue: "zero" });
  });
});

describe("redeemAmountIssueMessage", () => {
  it("stays quiet while the field is empty", () => {
    expect(redeemAmountIssueMessage("empty")).toBeNull();
  });

  it("explains each rejected input", () => {
    expect(redeemAmountIssueMessage("invalid")).toMatch(/Enter a number/);
    expect(redeemAmountIssueMessage("too-many-decimals")).toMatch(
      /18 decimals/,
    );
    expect(redeemAmountIssueMessage("zero")).toMatch(/greater than zero/);
    expect(redeemAmountIssueMessage("not-whole-dusd")).toMatch(
      /steps of 0.000001 dUSD/,
    );
  });
});

describe("formatDusdInput", () => {
  it("trims trailing zeros", () => {
    expect(formatDusdInput(BigInt("100000000000000000000"))).toBe("100");
    expect(formatDusdInput(BigInt("100500000000000000000"))).toBe("100.5");
    expect(formatDusdInput(BigInt("1"))).toBe("0.000000000000000001");
  });
});

describe("scale checks and conversion", () => {
  it("only accepts whole dUSD multiples of the 1e12 scale", () => {
    expect(isWholeDusd(BigInt("100000000000000000000"))).toBe(true);
    expect(isWholeDusd(BigInt("1000000000000"))).toBe(true);
    expect(isWholeDusd(BigInt("999999999999"))).toBe(false);
    expect(isWholeDusd(BigInt(0))).toBe(false);
  });

  it("converts dUSD back to 6-decimal collateral at the 1e12 scale", () => {
    expect(DEFAULT_CONTROLLER_SCALE).toBe(BigInt(1_000_000_000_000));
    expect(collateralForDusd(BigInt("100000000000000000000"))).toBe(
      BigInt(100_000_000),
    );
  });

  it("only needs an approval when the allowance is short", () => {
    expect(needsApproval(BigInt(0), BigInt(1))).toBe(true);
    expect(needsApproval(BigInt(100), BigInt(100))).toBe(false);
  });

  it("keeps the backing ratio at 100% after a redeem", () => {
    expect(
      previewBackingRatioBps(
        BigInt(100_000_000),
        BigInt("100000000000000000000"),
        BigInt("50000000000000000000"),
      ),
    ).toBe(BigInt(10_000));
  });
});

describe("redeem error mapping", () => {
  it("recognises the controller and token custom errors", () => {
    expect(redeemErrorName(new Error("execution reverted: NotCompliant"))).toBe(
      "NotCompliant",
    );
    expect(redeemErrorName(new Error("reverted with NotMultipleOfScale"))).toBe(
      "NotMultipleOfScale",
    );
    expect(redeemErrorName(new Error("EnforcedPause"))).toBe("Paused");
    expect(redeemErrorName(new Error("TransferNotCompliant"))).toBe(
      "TransferNotCompliant",
    );
  });

  it("recognises the ERC-20 allowance and balance errors", () => {
    expect(
      redeemErrorName(new Error("ERC20InsufficientAllowance(0xabc, 0, 100)")),
    ).toBe("InsufficientAllowance");
    expect(
      redeemErrorName(new Error("ERC20InsufficientBalance(0xabc, 0, 100)")),
    ).toBe("InsufficientBalance");
  });

  it("recognises a wallet rejection", () => {
    expect(
      redeemErrorName({ name: "UserRejectedRequestError", message: "denied" }),
    ).toBe("UserRejected");
  });

  it("explains the failure modes the user can act on", () => {
    expect(redeemErrorMessage(new Error("NotCompliant"))).toMatch(
      /compliance policy/,
    );
    expect(redeemErrorMessage(new Error("NotMultipleOfScale"))).toMatch(
      /steps of 0.000001 dUSD/,
    );
    expect(redeemErrorMessage(new Error("EnforcedPause"))).toMatch(/paused/);
    expect(redeemErrorMessage(new Error("ERC20InsufficientAllowance"))).toMatch(
      /Approve dUSD/,
    );
    expect(redeemErrorMessage(new Error("ERC20InsufficientBalance"))).toMatch(
      /not have enough dUSD/,
    );
  });

  it("falls back to the original message", () => {
    expect(redeemErrorName(new Error("boom"))).toBe("Unknown");
    expect(redeemErrorMessage(new Error("boom"))).toBe("boom");
    expect(redeemErrorMessage("not an error")).toBe("The redeem failed.");
  });
});
