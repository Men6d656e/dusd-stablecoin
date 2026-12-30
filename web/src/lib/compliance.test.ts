import { describe, expect, it } from "vitest";
import {
  complianceReasons,
  complianceVerdict,
  formatJurisdiction,
  lookupIssueMessage,
  modeLabel,
  parseLookupAddress,
} from "./compliance";

const ADDRESS = "0xC2e109C0694EA4D120E338E005Da3Ae1d14391D5";

const OPEN = {
  allowed: true,
  allowlisted: false,
  blocked: false,
  jurisdictionCode: 0,
  jurisdictionAllowed: false,
  allowlistEnabled: false,
  jurisdictionCheckEnabled: false,
};

describe("parseLookupAddress", () => {
  it("accepts a valid address in any case, including the zero address", () => {
    expect(parseLookupAddress(ADDRESS)).toEqual({
      ok: true,
      address: ADDRESS,
    });
    expect(parseLookupAddress(ADDRESS.toLowerCase())).toEqual({
      ok: true,
      address: ADDRESS.toLowerCase(),
    });
    expect(
      parseLookupAddress("0x0000000000000000000000000000000000000000"),
    ).toEqual({
      ok: true,
      address: "0x0000000000000000000000000000000000000000",
    });
  });

  it("rejects empty and malformed input", () => {
    expect(parseLookupAddress("")).toEqual({ ok: false, issue: "empty" });
    expect(parseLookupAddress("0x123")).toEqual({
      ok: false,
      issue: "invalid",
    });
    expect(parseLookupAddress("not-an-address")).toEqual({
      ok: false,
      issue: "invalid",
    });
  });
});

describe("lookupIssueMessage", () => {
  it("stays quiet while empty and explains invalid input", () => {
    expect(lookupIssueMessage("empty")).toBeNull();
    expect(lookupIssueMessage("invalid")).toMatch(/valid 0x address/);
  });
});

describe("compliance rules", () => {
  it("allows an open policy with no reasons", () => {
    expect(complianceReasons(OPEN)).toEqual([]);
    expect(complianceVerdict(OPEN)).toBe("Allowed");
  });

  it("explains a block even when the address is allowlisted", () => {
    const input = {
      ...OPEN,
      allowed: false,
      blocked: true,
      allowlisted: true,
    };
    expect(complianceReasons(input)).toEqual(["Address is blocked."]);
    expect(complianceVerdict(input)).toBe("Denied");
  });

  it("explains allowlist mode", () => {
    const input = {
      ...OPEN,
      allowed: false,
      allowlistEnabled: true,
    };
    expect(complianceReasons(input)).toEqual([
      "Allowlist mode is on and this address is not allowlisted.",
    ]);
  });

  it("explains the jurisdiction check with and without a code", () => {
    expect(
      complianceReasons({
        ...OPEN,
        allowed: false,
        jurisdictionCheckEnabled: true,
        jurisdictionCode: 0,
      }),
    ).toEqual([
      "Jurisdiction check is on and this address has no country code recorded.",
    ]);
    expect(
      complianceReasons({
        ...OPEN,
        allowed: false,
        jurisdictionCheckEnabled: true,
        jurisdictionCode: 840,
      }),
    ).toEqual(["Jurisdiction check is on and code 840 is not allowed."]);
    expect(
      complianceReasons({
        ...OPEN,
        jurisdictionCheckEnabled: true,
        jurisdictionCode: 840,
        jurisdictionAllowed: true,
      }),
    ).toEqual([]);
  });

  it("formats jurisdiction codes and mode labels", () => {
    expect(formatJurisdiction(0)).toBe("Not recorded");
    expect(formatJurisdiction(840)).toBe("840");
    expect(modeLabel(true)).toBe("On");
    expect(modeLabel(false)).toBe("Off");
  });
});
