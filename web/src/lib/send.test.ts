import { describe, expect, it } from "vitest";
import {
  formatDusdInput,
  isOverBalance,
  parseDusdInput,
  parseRecipient,
  recipientIssueMessage,
  sendErrorMessage,
  sendErrorName,
  watchAssetParams,
} from "./send";

const SENDER = "0xC2e109C0694EA4D120E338E005Da3Ae1d14391D5";
const RECIPIENT = "0x1111111111111111111111111111111111111111";

describe("parseRecipient", () => {
  it("accepts a valid address in any case and normalises the casing", () => {
    expect(parseRecipient(RECIPIENT, SENDER)).toEqual({
      ok: true,
      address: RECIPIENT,
    });
    expect(parseRecipient(RECIPIENT.toUpperCase().replace("0X", "0x"))).toEqual(
      { ok: true, address: RECIPIENT },
    );
  });

  it("rejects empty, malformed, zero, and self addresses", () => {
    expect(parseRecipient("")).toEqual({ ok: false, issue: "empty" });
    expect(parseRecipient("0x123")).toEqual({ ok: false, issue: "invalid" });
    expect(parseRecipient("hello")).toEqual({ ok: false, issue: "invalid" });
    expect(
      parseRecipient("0x0000000000000000000000000000000000000000", SENDER),
    ).toEqual({ ok: false, issue: "zero-address" });
    expect(parseRecipient(SENDER.toLowerCase(), SENDER)).toEqual({
      ok: false,
      issue: "self",
    });
  });
});

describe("recipientIssueMessage", () => {
  it("stays quiet while empty and explains the rest", () => {
    expect(recipientIssueMessage("empty")).toBeNull();
    expect(recipientIssueMessage("invalid")).toMatch(/valid 0x address/);
    expect(recipientIssueMessage("zero-address")).toMatch(/zero address/);
    expect(recipientIssueMessage("self")).toMatch(/your own address/);
  });
});

describe("amount helpers", () => {
  it("reuses the strict 18-decimal dUSD parser and formatter", () => {
    expect(parseDusdInput("10")).toEqual({
      ok: true,
      value: BigInt("10000000000000000000"),
    });
    expect(formatDusdInput(BigInt("10000000000000000000"))).toBe("10");
  });

  it("detects an amount above the balance", () => {
    expect(isOverBalance(BigInt(10), BigInt(9))).toBe(true);
    expect(isOverBalance(BigInt(10), BigInt(10))).toBe(false);
    expect(isOverBalance(BigInt(10), undefined)).toBe(false);
  });
});

describe("send error mapping", () => {
  it("maps the token errors a transfer can hit", () => {
    expect(
      sendErrorName(new Error("ERC20InsufficientBalance(0xabc, 0, 100)")),
    ).toBe("InsufficientBalance");
    expect(sendErrorName(new Error("TransferNotCompliant(0xa, 0xb)"))).toBe(
      "NotCompliant",
    );
    expect(sendErrorName(new Error("EnforcedPause"))).toBe("Paused");
    expect(sendErrorName(new Error("ZeroAmount"))).toBe("ZeroAmount");
    expect(
      sendErrorName({ name: "UserRejectedRequestError", message: "denied" }),
    ).toBe("UserRejected");
  });

  it("explains each failure and falls back to the original message", () => {
    expect(sendErrorMessage(new Error("ERC20InsufficientBalance"))).toMatch(
      /not have enough dUSD/,
    );
    expect(sendErrorMessage(new Error("TransferNotCompliant"))).toMatch(
      /compliance policy/,
    );
    expect(sendErrorMessage(new Error("EnforcedPause"))).toMatch(/paused/);
    expect(sendErrorMessage(new Error("boom"))).toBe("boom");
    expect(sendErrorMessage("nope")).toBe("The transfer failed.");
  });
});

describe("watchAssetParams", () => {
  it("builds the ERC-20 watch request for dUSD", () => {
    expect(watchAssetParams(RECIPIENT)).toEqual({
      type: "ERC20",
      options: { address: RECIPIENT, symbol: "dUSD", decimals: 18 },
    });
  });
});
