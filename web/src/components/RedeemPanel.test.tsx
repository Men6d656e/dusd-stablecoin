import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The redeem panel decides which of two transactions is next and never sends a
 * dust or unaffordable amount to a wallet. Mocks are stateful so the
 * approve → redeem transition can be walked end to end.
 */
const APPROVE_HASH = `0x${"c".repeat(64)}`;
const REDEEM_HASH = `0x${"d".repeat(64)}`;

const state = vi.hoisted(() => ({
  isConnected: true,
  chainId: 84532,
  dusdBalance: BigInt("1000000000000000000000"),
  allowance: BigInt(0),
  refetchedAllowance: BigInt(0),
  allowed: true as boolean | undefined,
  paused: false as boolean | undefined,
  allowanceError: undefined as Error | undefined,
  allowedError: undefined as Error | undefined,
  pausedError: undefined as Error | undefined,
  hasApproveRequest: true,
  hasRedeemRequest: true,
  approveData: undefined as string | undefined,
  approveError: undefined as Error | undefined,
  approveRequest: undefined as unknown,
  approveReceiptSuccess: false,
  approveReceiptError: undefined as Error | undefined,
  redeemData: undefined as string | undefined,
  redeemError: undefined as Error | undefined,
  redeemRequest: undefined as unknown,
  redeemReceiptSuccess: false,
  redeemReceiptError: undefined as Error | undefined,
}));

vi.mock("wagmi", () => ({
  useConnection: () => ({
    address: "0xC2e109C0694EA4D120E338E005Da3Ae1d14391D5",
    isConnected: state.isConnected,
    chainId: state.chainId,
  }),
  useBlockNumber: () => ({ data: BigInt(100) }),
  useWaitForTransactionReceipt: ({ hash }: { hash?: string }) => {
    const isApprove = hash !== undefined && hash === state.approveData;
    const isRedeem = hash !== undefined && hash === state.redeemData;
    const error = isApprove
      ? state.approveReceiptError
      : isRedeem
        ? state.redeemReceiptError
        : undefined;
    return {
      data: undefined,
      isLoading: false,
      isSuccess:
        (isApprove && state.approveReceiptSuccess) ||
        (isRedeem && state.redeemReceiptSuccess),
      isError: error !== undefined,
      error,
    };
  },
}));

vi.mock("@/lib/networks", () => ({
  activeNetwork: "base-sepolia",
  activeChain: { id: 84532 },
  activeChainId: 84532,
  explorerTxUrl: (_network: string, hash: string) =>
    `https://sepolia.basescan.org/tx/${hash}`,
  activeNetworkConfig: {
    chainId: 84532,
    label: "Base Sepolia",
    tier: "testnet",
    defaultRpcUrl: "https://sepolia.base.org",
    explorerTxUrl: "https://sepolia.basescan.org/tx/",
  },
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

vi.mock("@/generated/contracts", () => {
  const read = (value: () => bigint | boolean | undefined) => () => ({
    data: value(),
    error: undefined,
    isFetching: false,
    refetch: vi.fn(),
  });
  const simulate = (hasRequest: () => boolean) => (config: unknown) => ({
    data: hasRequest() ? { request: config } : undefined,
    error: undefined,
  });

  return {
    useReadCompliancePolicyIsAllowed: () => ({
      data: state.allowed,
      error: state.allowedError,
      isFetching: false,
      refetch: vi.fn(),
    }),
    useReadDUsdAllowance: () => ({
      data: state.allowance,
      error: state.allowanceError,
      isFetching: false,
      refetch: () => {
        state.allowance = state.refetchedAllowance;
        return Promise.resolve();
      },
    }),
    useReadDUsdBalanceOf: read(() => state.dusdBalance),
    useReadDUsdPaused: () => ({
      data: state.paused,
      error: state.pausedError,
      isFetching: false,
      refetch: vi.fn(),
    }),
    useReadDUsdTotalSupply: read(() => BigInt("1000000000000000000000")),
    useReadMintRedeemControllerScale: read(() => BigInt(1_000_000_000_000)),
    useReadMockUsdcBalanceOf: read(() => BigInt(0)),
    useReadReserveVaultDeposits: read(() => BigInt(1_000_000_000)),
    useReadReserveVaultTotalAssets: read(() => BigInt(1_000_000_000)),
    useSimulateDUsdApprove: simulate(() => state.hasApproveRequest),
    useSimulateMintRedeemControllerRedeem: simulate(
      () => state.hasRedeemRequest,
    ),
    useWriteDUsdApprove: () => ({
      data: state.approveData,
      error: state.approveError,
      isPending: false,
      mutate: (request: unknown) => {
        state.approveRequest = request;
        state.approveData = APPROVE_HASH;
      },
    }),
    useWriteMintRedeemControllerRedeem: () => ({
      data: state.redeemData,
      error: state.redeemError,
      isPending: false,
      mutate: (request: unknown) => {
        state.redeemRequest = request;
        state.redeemData = REDEEM_HASH;
      },
    }),
  };
});

import { RedeemPanel } from "./RedeemPanel";

function actionButton(): HTMLButtonElement {
  return screen.getByTestId("redeem-action") as HTMLButtonElement;
}

function typeAmount(value: string) {
  fireEvent.change(screen.getByTestId("redeem-amount"), {
    target: { value },
  });
}

beforeEach(() => {
  state.isConnected = true;
  state.chainId = 84532;
  state.dusdBalance = BigInt("1000000000000000000000");
  state.allowance = BigInt(0);
  state.refetchedAllowance = BigInt(0);
  state.allowed = true;
  state.paused = false;
  state.allowanceError = undefined;
  state.allowedError = undefined;
  state.pausedError = undefined;
  state.hasApproveRequest = true;
  state.hasRedeemRequest = true;
  state.approveData = undefined;
  state.approveError = undefined;
  state.approveRequest = undefined;
  state.approveReceiptSuccess = false;
  state.approveReceiptError = undefined;
  state.redeemData = undefined;
  state.redeemError = undefined;
  state.redeemRequest = undefined;
  state.redeemReceiptSuccess = false;
  state.redeemReceiptError = undefined;
});

afterEach(cleanup);

describe("RedeemPanel", () => {
  it("asks for a wallet before showing the form", () => {
    state.isConnected = false;
    render(<RedeemPanel />);
    expect(screen.getByText(/Connect a wallet to redeem dUSD/)).not.toBeNull();
    expect(screen.queryByTestId("redeem-action")).toBeNull();
  });

  it("asks for the right chain before showing the form", () => {
    state.chainId = 1;
    render(<RedeemPanel />);
    expect(screen.getByText(/Switch to Base Sepolia/)).not.toBeNull();
    expect(screen.queryByTestId("redeem-action")).toBeNull();
  });

  it("starts disabled until an amount is typed", () => {
    render(<RedeemPanel />);
    expect(actionButton().textContent).toBe("Enter an amount");
    expect(actionButton().disabled).toBe(true);
  });

  it("offers the approval first when the allowance is short", () => {
    render(<RedeemPanel />);
    typeAmount("100");
    expect(actionButton().textContent).toBe("Approve 100 dUSD");
    expect(actionButton().disabled).toBe(false);
    expect(screen.getByText(/Step 1 of 2/)).not.toBeNull();
  });

  it("approves the controller, never the vault", () => {
    render(<RedeemPanel />);
    typeAmount("100");
    fireEvent.click(actionButton());

    expect(state.approveRequest).toMatchObject({
      address: "0x530d583c44E44cc07154741f4D4B4cc9500bfa43",
      args: [
        "0xDc042BA286F204231A7aa7bc1eC1208aB03D65C2",
        BigInt("100000000000000000000"),
      ],
    });
  });

  it("moves to the redeem after the approval confirms and the allowance refetches", () => {
    const { rerender } = render(<RedeemPanel />);
    typeAmount("100");
    fireEvent.click(actionButton());
    rerender(<RedeemPanel />);

    state.approveReceiptSuccess = true;
    state.refetchedAllowance = BigInt("100000000000000000000");
    rerender(<RedeemPanel />);
    rerender(<RedeemPanel />);

    expect(state.allowance).toBe(BigInt("100000000000000000000"));
    expect(actionButton().textContent).toBe("Redeem 100 dUSD");
    expect(screen.getByText(/Step 2 of 2/)).not.toBeNull();
  });

  it("offers the redeem once the controller is approved", () => {
    state.allowance = BigInt("100000000000000000000");
    render(<RedeemPanel />);
    typeAmount("100");
    expect(actionButton().textContent).toBe("Redeem 100 dUSD");
    expect(actionButton().disabled).toBe(false);
  });

  it("submits the parsed dUSD amount to the controller", () => {
    state.allowance = BigInt("100000000000000000000");
    render(<RedeemPanel />);
    typeAmount("100");
    fireEvent.click(actionButton());

    expect(state.redeemRequest).toMatchObject({
      address: "0xDc042BA286F204231A7aa7bc1eC1208aB03D65C2",
      args: [BigInt("100000000000000000000")],
    });
  });

  it("clears the form and reports the released mUSDC after confirmation", () => {
    state.allowance = BigInt("100000000000000000000");
    const { rerender } = render(<RedeemPanel />);
    typeAmount("100");
    fireEvent.click(actionButton());
    rerender(<RedeemPanel />);

    state.redeemReceiptSuccess = true;
    rerender(<RedeemPanel />);

    expect(
      (screen.getByTestId("redeem-amount") as HTMLInputElement).value,
    ).toBe("");
    expect(screen.getByText(/Redeemed for 100.00 mUSDC/)).not.toBeNull();
  });

  it("surfaces a mined-but-reverted redeem instead of staying pending", () => {
    state.allowance = BigInt("100000000000000000000");
    state.redeemReceiptError = new Error("execution reverted: NotCompliant");
    const { rerender } = render(<RedeemPanel />);
    typeAmount("100");
    fireEvent.click(actionButton());
    rerender(<RedeemPanel />);

    expect(
      screen.getByText(/not allowed by the compliance policy/),
    ).not.toBeNull();
  });

  it("blocks an amount larger than the balance", () => {
    render(<RedeemPanel />);
    typeAmount("5000");
    expect(actionButton().textContent).toBe("Amount exceeds balance");
    expect(actionButton().disabled).toBe(true);
    expect(screen.getByText(/You only have 1000.00 dUSD/)).not.toBeNull();
  });

  it("rejects dust before simulation", () => {
    render(<RedeemPanel />);
    typeAmount("0.0000005");
    expect(actionButton().textContent).toBe("Amount has dust");
    expect(actionButton().disabled).toBe(true);
    expect(screen.getByText(/steps of 0.000001 dUSD/)).not.toBeNull();
  });

  it("explains a compliance rejection instead of offering a transaction", () => {
    state.allowed = false;
    render(<RedeemPanel />);
    typeAmount("100");
    expect(screen.getByTestId("redeem-policy-error")).not.toBeNull();
    expect(actionButton().textContent).toBe("Address not allowed");
    expect(actionButton().disabled).toBe(true);
  });

  it("blocks the redeem while dUSD is paused", () => {
    state.paused = true;
    render(<RedeemPanel />);
    typeAmount("100");
    expect(actionButton().textContent).toBe("dUSD is paused");
    expect(actionButton().disabled).toBe(true);
  });

  it("reports a failed allowance read instead of pretending it is zero", () => {
    state.allowanceError = new Error("rpc unavailable");
    render(<RedeemPanel />);
    typeAmount("100");
    expect(screen.getByTestId("redeem-read-error")).not.toBeNull();
    expect(actionButton().disabled).toBe(true);
  });

  it("rejects more than 18 decimals before simulation", () => {
    render(<RedeemPanel />);
    typeAmount(`1.${"1".repeat(19)}`);
    expect(screen.getByText(/at most 18 digits/)).not.toBeNull();
    expect(actionButton().disabled).toBe(true);
  });

  it("fills the full balance with the Max button", () => {
    render(<RedeemPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Max" }));
    expect(
      (screen.getByTestId("redeem-amount") as HTMLInputElement).value,
    ).toBe("1000");
  });
});
