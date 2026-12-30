import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  isConnected: false,
  blockNumber: BigInt(50) as bigint | undefined,
  allowlistEnabled: false as boolean | undefined,
  jurisdictionCheckEnabled: false as boolean | undefined,
  allowed: true as boolean | undefined,
  allowlisted: false as boolean | undefined,
  blocked: false as boolean | undefined,
  jurisdiction: 0 as number | undefined,
  jurisdictionAllowed: false as boolean | undefined,
  lookupError: undefined as Error | undefined,
  policyError: undefined as Error | undefined,
}));

vi.mock("wagmi", () => ({
  useConnection: () => ({
    address: "0xC2e109C0694EA4D120E338E005Da3Ae1d14391D5",
    isConnected: state.isConnected,
  }),
  useBlockNumber: () => ({ data: state.blockNumber }),
}));

vi.mock("@/lib/contracts", () => ({
  contracts: {
    MockUSDC: "0xd5687e74B3c26aA25c2a5985E2Ff974A99Fd563C",
    CompliancePolicy: "0x61994d53cadf2cD8786E4ea84Dc497d1ccC755F5",
    ReserveVault: "0x0d065884ce8D542510bF6b99B6Da8055e39f3dF5",
    dUSD: "0x530d583c44E44cc07154741f4D4B4cc9500bfa43",
    MintRedeemController: "0xDc042BA286F204231A7aa7bc1eC1208aB03D65C2",
    TokenFaucet: "0xa10D4D20d9B856f2B8e4152C3e0d1802ADdc06cD",
    FixedPriceSource: "0x4B7C3301b3AeCeE64f8d0622a2fE0813404f3346",
  },
}));

vi.mock("@/lib/networks", () => ({
  activeNetworkConfig: {
    chainId: 84532,
    label: "Base Sepolia",
    tier: "testnet",
    defaultRpcUrl: "https://sepolia.base.org",
    explorerTxUrl: "https://sepolia.basescan.org/tx/",
  },
}));

vi.mock("@/generated/contracts", () => {
  const read =
    (
      value: () => bigint | number | boolean | undefined,
      error?: () => Error | undefined,
    ) =>
    () => ({
      data: value(),
      error: error?.(),
      isFetching: false,
      refetch: vi.fn(),
    });
  return {
    useReadCompliancePolicyAllowlistEnabled: read(
      () => state.allowlistEnabled,
      () => state.policyError,
    ),
    useReadCompliancePolicyJurisdictionCheckEnabled: read(
      () => state.jurisdictionCheckEnabled,
    ),
    useReadCompliancePolicyIsAllowed: read(
      () => state.allowed,
      () => state.lookupError,
    ),
    useReadCompliancePolicyIsAllowlisted: read(() => state.allowlisted),
    useReadCompliancePolicyIsBlocked: read(() => state.blocked),
    useReadCompliancePolicyJurisdictionOf: read(() => state.jurisdiction),
    useReadCompliancePolicyJurisdictionAllowed: read(
      () => state.jurisdictionAllowed,
    ),
  };
});

import { CompliancePanel } from "./CompliancePanel";

const ADDRESS = "0x1111111111111111111111111111111111111111";

function typeAddress(value: string) {
  fireEvent.change(screen.getByTestId("compliance-address"), {
    target: { value },
  });
}

beforeEach(() => {
  state.isConnected = false;
  state.blockNumber = BigInt(50);
  state.allowlistEnabled = false;
  state.jurisdictionCheckEnabled = false;
  state.allowed = true;
  state.allowlisted = false;
  state.blocked = false;
  state.jurisdiction = 0;
  state.jurisdictionAllowed = false;
  state.lookupError = undefined;
  state.policyError = undefined;
});

afterEach(cleanup);

describe("CompliancePanel", () => {
  it("shows the policy mode switches", () => {
    state.allowlistEnabled = true;
    state.jurisdictionCheckEnabled = true;
    render(<CompliancePanel />);
    expect(screen.getByTestId("compliance-allowlist-mode").textContent).toBe(
      "On",
    );
    expect(screen.getByTestId("compliance-jurisdiction-mode").textContent).toBe(
      "On",
    );
  });

  it("says nothing about an address until one is typed", () => {
    render(<CompliancePanel />);
    expect(screen.queryByTestId("compliance-verdict")).toBeNull();
  });

  it("rejects malformed input", () => {
    render(<CompliancePanel />);
    typeAddress("0x123");
    expect(screen.getByText(/valid 0x address/)).not.toBeNull();
    expect(screen.queryByTestId("compliance-verdict")).toBeNull();
  });

  it("shows an allowed address with its reads", () => {
    render(<CompliancePanel />);
    typeAddress(ADDRESS);
    expect(screen.getByTestId("compliance-verdict").textContent).toMatch(
      /Allowed: this address can use/,
    );
    expect(screen.getByTestId("compliance-allowed").textContent).toBe("true");
    expect(screen.getByTestId("compliance-allowlisted").textContent).toBe(
      "false",
    );
    expect(screen.getByTestId("compliance-blocked").textContent).toBe("false");
    expect(screen.getByTestId("compliance-jurisdiction").textContent).toBe(
      "Not recorded",
    );
    expect(screen.getByTestId("compliance-reasons").textContent).toMatch(
      /No policy rule denies/,
    );
  });

  it("explains a blocked address", () => {
    state.allowed = false;
    state.blocked = true;
    render(<CompliancePanel />);
    typeAddress(ADDRESS);
    expect(screen.getByTestId("compliance-verdict").textContent).toMatch(
      /Denied: this address cannot use/,
    );
    expect(screen.getByTestId("compliance-reasons").textContent).toMatch(
      /Address is blocked/,
    );
  });

  it("explains allowlist mode and jurisdiction denial", () => {
    state.allowlistEnabled = true;
    state.jurisdictionCheckEnabled = true;
    state.jurisdiction = 840;
    state.allowed = false;
    render(<CompliancePanel />);
    typeAddress(ADDRESS);
    const reasons = screen.getByTestId("compliance-reasons").textContent ?? "";
    expect(reasons).toMatch(/Allowlist mode is on/);
    expect(reasons).toMatch(/code 840 is not allowed/);
    expect(screen.getByTestId("compliance-jurisdiction").textContent).toBe(
      "840",
    );
  });

  it("reports a failed lookup instead of guessing", () => {
    state.lookupError = new Error("rpc down");
    render(<CompliancePanel />);
    typeAddress(ADDRESS);
    expect(screen.getByTestId("compliance-lookup-error").textContent).toMatch(
      /rpc down/,
    );
  });

  it("lets a connected wallet fill its own address", () => {
    state.isConnected = true;
    render(<CompliancePanel />);
    fireEvent.click(screen.getByRole("button", { name: "Use my address" }));
    expect(
      (screen.getByTestId("compliance-address") as HTMLInputElement).value,
    ).toBe("0xC2e109C0694EA4D120E338E005Da3Ae1d14391D5");
  });
});
