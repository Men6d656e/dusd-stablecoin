import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  assets: BigInt(100_000_000) as bigint | undefined,
  deposits: BigInt(100_000_000) as bigint | undefined,
  surplus: BigInt(0) as bigint | undefined,
  supply: BigInt("100000000000000000000") as bigint | undefined,
  paused: false as boolean | undefined,
  assetsError: undefined as Error | undefined,
  blockNumber: BigInt(123) as bigint | undefined,
}));

vi.mock("wagmi", () => ({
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
  activeNetwork: "base-sepolia",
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
      value: () => bigint | boolean | undefined,
      error?: () => Error | undefined,
    ) =>
    () => ({
      data: value(),
      error: error?.(),
      isFetching: false,
      refetch: vi.fn(),
    });
  return {
    useReadReserveVaultTotalAssets: read(
      () => state.assets,
      () => state.assetsError,
    ),
    useReadReserveVaultTotalDeposits: read(() => state.deposits),
    useReadReserveVaultSurplus: read(() => state.surplus),
    useReadDUsdTotalSupply: read(() => state.supply),
    useReadDUsdPaused: read(() => state.paused),
  };
});

import { ReservesPanel } from "./ReservesPanel";

beforeEach(() => {
  state.assets = BigInt(100_000_000);
  state.deposits = BigInt(100_000_000);
  state.surplus = BigInt(0);
  state.supply = BigInt("100000000000000000000");
  state.paused = false;
  state.assetsError = undefined;
  state.blockNumber = BigInt(123);
});

afterEach(cleanup);

describe("ReservesPanel", () => {
  it("shows the vault numbers, ratio and fully backed status", () => {
    render(<ReservesPanel />);
    expect(screen.getByTestId("reserves-assets").textContent).toBe("100.00");
    expect(screen.getByTestId("reserves-supply").textContent).toBe("100.00");
    expect(screen.getByTestId("reserves-ratio").textContent).toBe("100.00%");
    expect(screen.getByTestId("reserves-status").textContent).toBe(
      "Fully backed",
    );
    expect(screen.getByTestId("reserves-invariant").textContent).toMatch(
      /Invariant holds/,
    );
    expect(screen.getByTestId("reserves-block").textContent).toBe("123");
    expect(screen.getByText(/dUSD is active/)).not.toBeNull();
  });

  it("flags an under-collateralised vault", () => {
    state.assets = BigInt(90_000_000);
    render(<ReservesPanel />);
    expect(screen.getByTestId("reserves-status").textContent).toBe(
      "Under-collateralised",
    );
    expect(screen.getByTestId("reserves-invariant").textContent).toMatch(
      /supply exceeds collateral by 10.00 dUSD/,
    );
  });

  it("shows the paused state from the token", () => {
    state.paused = true;
    render(<ReservesPanel />);
    expect(screen.getByText(/dUSD is paused/)).not.toBeNull();
  });

  it("reports a failed initial read instead of showing zeros", () => {
    state.assets = undefined;
    state.deposits = undefined;
    state.surplus = undefined;
    state.supply = undefined;
    state.paused = undefined;
    state.assetsError = new Error("rpc down");
    render(<ReservesPanel />);
    expect(screen.getByTestId("reserves-error").textContent).toBe("rpc down");
  });

  it("waits for a block before showing values", () => {
    state.blockNumber = undefined;
    state.assets = undefined;
    state.deposits = undefined;
    state.surplus = undefined;
    state.supply = undefined;
    state.paused = undefined;
    render(<ReservesPanel />);
    expect(screen.getByText(/Reading chain/)).not.toBeNull();
  });
});
