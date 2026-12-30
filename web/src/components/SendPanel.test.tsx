import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SEND_HASH = `0x${"e".repeat(64)}`;
const RECIPIENT = "0x1111111111111111111111111111111111111111";
const SENDER = "0xC2e109C0694EA4D120E338E005Da3Ae1d14391D5";

const state = vi.hoisted(() => ({
  isConnected: true,
  chainId: 84532,
  balance: BigInt("100000000000000000000"),
  paused: false as boolean | undefined,
  recipientAllowed: true as boolean | undefined,
  balanceError: undefined as Error | undefined,
  recipientAllowedError: undefined as Error | undefined,
  hasRequest: true,
  data: undefined as string | undefined,
  error: undefined as Error | undefined,
  request: undefined as unknown,
  receiptSuccess: false,
  receiptError: undefined as Error | undefined,
  watchAsset: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("wagmi", () => ({
  useConnection: () => ({
    address: SENDER,
    isConnected: state.isConnected,
    chainId: state.chainId,
  }),
  useWalletClient: () => ({ data: { watchAsset: state.watchAsset } }),
  useBlockNumber: () => ({ data: BigInt(100) }),
  useWaitForTransactionReceipt: ({ hash }: { hash?: string }) => ({
    data: undefined,
    isLoading: false,
    isSuccess:
      hash !== undefined && hash === state.data && state.receiptSuccess,
    isError: state.receiptError !== undefined,
    error: state.receiptError,
  }),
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

vi.mock("@/generated/contracts", () => ({
  useReadCompliancePolicyIsAllowed: () => ({
    data: state.recipientAllowed,
    error: state.recipientAllowedError,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useReadDUsdBalanceOf: () => ({
    data: state.balance,
    error: state.balanceError,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useReadDUsdPaused: () => ({
    data: state.paused,
    error: undefined,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useSimulateDUsdTransfer: (config: unknown) => ({
    data: state.hasRequest ? { request: config } : undefined,
    error: undefined,
  }),
  useWriteDUsdTransfer: () => ({
    data: state.data,
    error: state.error,
    isPending: false,
    mutate: (request: unknown) => {
      state.request = request;
      state.data = SEND_HASH;
    },
  }),
}));

import { SendPanel } from "./SendPanel";

function actionButton(): HTMLButtonElement {
  return screen.getByTestId("send-action") as HTMLButtonElement;
}

function fill(recipient: string, amount: string) {
  fireEvent.change(screen.getByTestId("send-recipient"), {
    target: { value: recipient },
  });
  fireEvent.change(screen.getByTestId("send-amount"), {
    target: { value: amount },
  });
}

beforeEach(() => {
  state.isConnected = true;
  state.chainId = 84532;
  state.balance = BigInt("100000000000000000000");
  state.paused = false;
  state.recipientAllowed = true;
  state.balanceError = undefined;
  state.recipientAllowedError = undefined;
  state.hasRequest = true;
  state.data = undefined;
  state.error = undefined;
  state.request = undefined;
  state.receiptSuccess = false;
  state.receiptError = undefined;
  state.watchAsset.mockReset();
});

afterEach(cleanup);

describe("SendPanel", () => {
  it("asks for a wallet before showing the form", () => {
    state.isConnected = false;
    render(<SendPanel />);
    expect(screen.queryByTestId("send-action")).toBeNull();
  });

  it("starts disabled until recipient and amount are valid", () => {
    render(<SendPanel />);
    expect(actionButton().textContent).toBe("Enter a recipient");
    expect(actionButton().disabled).toBe(true);

    fireEvent.change(screen.getByTestId("send-recipient"), {
      target: { value: "0x123" },
    });
    fireEvent.change(screen.getByTestId("send-amount"), {
      target: { value: "10" },
    });
    expect(actionButton().textContent).toBe("Invalid recipient");
    expect(actionButton().disabled).toBe(true);
  });

  it("rejects the zero address and self-send", () => {
    render(<SendPanel />);
    fill("0x0000000000000000000000000000000000000000", "10");
    expect(actionButton().textContent).toBe("Zero address");
    expect(actionButton().disabled).toBe(true);

    fill(SENDER.toLowerCase(), "10");
    expect(actionButton().textContent).toBe("Self address");
    expect(actionButton().disabled).toBe(true);
  });

  it("sends the parsed amount to the normalised recipient", () => {
    render(<SendPanel />);
    fill(RECIPIENT.toUpperCase().replace("0X", "0x"), "10");
    expect(actionButton().textContent).toBe("Send 10 dUSD");
    expect(actionButton().disabled).toBe(false);
    fireEvent.click(actionButton());

    expect(state.request).toMatchObject({
      address: "0x530d583c44E44cc07154741f4D4B4cc9500bfa43",
      args: [RECIPIENT, BigInt("10000000000000000000")],
    });
  });

  it("clears the form and reports the transfer after confirmation", () => {
    const { rerender } = render(<SendPanel />);
    fill(RECIPIENT, "10");
    fireEvent.click(actionButton());
    rerender(<SendPanel />);

    state.receiptSuccess = true;
    rerender(<SendPanel />);

    expect(
      (screen.getByTestId("send-recipient") as HTMLInputElement).value,
    ).toBe("");
    expect(screen.getByText(/Sent 10 dUSD to 0x1111…1111/)).not.toBeNull();
  });

  it("surfaces a mined-but-reverted transfer", () => {
    state.receiptError = new Error("execution reverted: TransferNotCompliant");
    const { rerender } = render(<SendPanel />);
    fill(RECIPIENT, "10");
    fireEvent.click(actionButton());
    rerender(<SendPanel />);

    expect(screen.getByText(/blocked by the compliance policy/)).not.toBeNull();
  });

  it("blocks an amount larger than the balance", () => {
    render(<SendPanel />);
    fill(RECIPIENT, "500");
    expect(actionButton().textContent).toBe("Amount exceeds balance");
    expect(actionButton().disabled).toBe(true);
  });

  it("explains a blocked recipient instead of offering a transfer", () => {
    state.recipientAllowed = false;
    render(<SendPanel />);
    fill(RECIPIENT, "10");
    expect(screen.getByTestId("send-policy-error")).not.toBeNull();
    expect(actionButton().textContent).toBe("Recipient not allowed");
    expect(actionButton().disabled).toBe(true);
  });

  it("blocks the transfer while dUSD is paused", () => {
    state.paused = true;
    render(<SendPanel />);
    fill(RECIPIENT, "10");
    expect(actionButton().textContent).toBe("dUSD is paused");
    expect(actionButton().disabled).toBe(true);
  });

  it("reports a failed balance read instead of guessing", () => {
    state.balanceError = new Error("rpc down");
    render(<SendPanel />);
    fill(RECIPIENT, "10");
    expect(screen.getByTestId("send-read-error")).not.toBeNull();
    expect(actionButton().disabled).toBe(true);
  });

  it("asks the wallet to watch the deployment's dUSD token", async () => {
    state.watchAsset.mockResolvedValue(true);
    render(<SendPanel />);
    fireEvent.click(screen.getByTestId("add-to-wallet"));
    expect(state.watchAsset).toHaveBeenCalledWith({
      type: "ERC20",
      options: {
        address: "0x530d583c44E44cc07154741f4D4B4cc9500bfa43",
        symbol: "dUSD",
        decimals: 18,
      },
    });
  });

  it("fills the full balance with the Max button", () => {
    render(<SendPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Max" }));
    expect((screen.getByTestId("send-amount") as HTMLInputElement).value).toBe(
      "100",
    );
  });
});
