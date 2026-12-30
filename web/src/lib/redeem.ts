import {
  BaseError,
  ContractFunctionRevertedError,
  formatUnits,
  parseUnits,
} from "viem";
import { backingRatioBps, DUSD_DECIMALS } from "./format";

export const DEFAULT_CONTROLLER_SCALE = BigInt(10) ** BigInt(DUSD_DECIMALS - 6);

export type RedeemAmountIssue =
  | "empty"
  | "invalid"
  | "too-many-decimals"
  | "zero"
  | "not-whole-dusd";

export type ParsedRedeemAmount =
  | { ok: true; value: bigint }
  | { ok: false; issue: RedeemAmountIssue };

/**
 * Parse a user-typed dUSD amount without rounding silently. dUSD has 18
 * decimals, so parseUnits would round a 19-digit fraction; this rejects it
 * instead. The two shorthand forms humans type (".5" and "5.") are accepted.
 */
export function parseDusdInput(
  raw: string,
  decimals = DUSD_DECIMALS,
): ParsedRedeemAmount {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: false, issue: "empty" };
  if (!/^\d*\.?\d*$/.test(trimmed) || trimmed === ".") {
    return { ok: false, issue: "invalid" };
  }

  const [whole, fraction = ""] = trimmed.split(".");
  if (fraction.length > decimals) {
    return { ok: false, issue: "too-many-decimals" };
  }

  const normalised = trimmed.startsWith(".")
    ? `0${trimmed}`
    : trimmed.endsWith(".")
      ? whole
      : trimmed;
  const value = parseUnits(normalised, decimals);
  if (value <= BigInt(0)) return { ok: false, issue: "zero" };

  return { ok: true, value };
}

export function redeemAmountIssueMessage(
  issue: RedeemAmountIssue,
): string | null {
  switch (issue) {
    case "empty":
      return null;
    case "invalid":
      return "Enter a number, for example 100.";
    case "too-many-decimals":
      return "dUSD has 18 decimals — use at most 18 digits after the point.";
    case "zero":
      return "Enter an amount greater than zero.";
    case "not-whole-dusd":
      return "Redeem in steps of 0.000001 dUSD (1 mUSDC). Dust below that step is rejected.";
  }
}

function trimFraction(text: string): string {
  if (!text.includes(".")) return text;
  return text.replace(/0+$/, "").replace(/\.$/, "");
}

/** Exact, unrounded dUSD amount for the button label and the Max button. */
export function formatDusdInput(value: bigint): string {
  return trimFraction(formatUnits(value, DUSD_DECIMALS));
}

/** The controller reverts with NotMultipleOfScale when the amount is not whole. */
export function isWholeDusd(
  amount: bigint,
  scale = DEFAULT_CONTROLLER_SCALE,
): boolean {
  return amount > BigInt(0) && amount % scale === BigInt(0);
}

/** burnFrom consumes an allowance, so here the controller is the spender. */
export function needsApproval(allowance: bigint, amount: bigint): boolean {
  return amount > BigInt(0) && allowance < amount;
}

/** 1 dUSD (1e18) redeems 1 mUSDC (1e6) at the default 1e12 scale. */
export function collateralForDusd(
  dusd: bigint,
  scale = DEFAULT_CONTROLLER_SCALE,
): bigint {
  return dusd / scale;
}

/** Backing ratio after a redeem; both sides shrink by the same economic amount. */
export function previewBackingRatioBps(
  assets: bigint,
  supply: bigint,
  dusdAmount: bigint,
  scale = DEFAULT_CONTROLLER_SCALE,
): bigint {
  const collateral = dusdAmount / scale;
  return backingRatioBps(assets - collateral, supply - dusdAmount);
}

export type RedeemErrorName =
  | "NotCompliant"
  | "ZeroAmount"
  | "NotMultipleOfScale"
  | "InsufficientAllowance"
  | "InsufficientBalance"
  | "Paused"
  | "TransferNotCompliant"
  | "UserRejected"
  | "Unknown";

function asRedeemErrorName(value: string | undefined): RedeemErrorName | null {
  switch (value) {
    case "NotCompliant":
    case "ZeroAmount":
    case "NotMultipleOfScale":
    case "EnforcedPause":
    case "TransferNotCompliant":
      return value === "EnforcedPause" ? "Paused" : value;
    case "ERC20InsufficientAllowance":
    case "InsufficientAllowance":
      return "InsufficientAllowance";
    case "ERC20InsufficientBalance":
    case "InsufficientBalance":
      return "InsufficientBalance";
    default:
      return null;
  }
}

export function redeemErrorName(error: unknown): RedeemErrorName {
  if (error instanceof BaseError) {
    const reverted = error.walk(
      (candidate) => candidate instanceof ContractFunctionRevertedError,
    );
    if (reverted instanceof ContractFunctionRevertedError) {
      const named = asRedeemErrorName(reverted.data?.errorName);
      if (named) return named;
    }
  }

  if (typeof error === "object" && error !== null) {
    const candidate = error as { name?: string; message?: string };
    if (candidate.name === "UserRejectedRequestError") return "UserRejected";

    const match = candidate.message?.match(
      /\b(NotCompliant|ZeroAmount|NotMultipleOfScale|EnforcedPause|TransferNotCompliant|ERC20InsufficientAllowance|ERC20InsufficientBalance)\b/,
    );
    if (match) return asRedeemErrorName(match[1]) ?? "Unknown";
  }

  return "Unknown";
}

export function redeemErrorMessage(error: unknown): string {
  switch (redeemErrorName(error)) {
    case "NotCompliant":
      return "This address is not allowed by the compliance policy, so it cannot redeem dUSD.";
    case "ZeroAmount":
      return "Enter an amount greater than zero.";
    case "NotMultipleOfScale":
      return "Redeem in steps of 0.000001 dUSD (1 mUSDC). Dust below that step is rejected.";
    case "InsufficientAllowance":
      return "Approve dUSD for the controller before redeeming.";
    case "InsufficientBalance":
      return "You do not have enough dUSD for this redeem.";
    case "Paused":
      return "dUSD is paused, so redemptions are blocked until it is unpaused.";
    case "TransferNotCompliant":
      return "This transfer is blocked by the compliance policy.";
    case "UserRejected":
      return "You rejected the transaction in your wallet.";
    default:
      return error instanceof Error ? error.message : "The redeem failed.";
  }
}
