import { isAddress } from "viem";

export type { ParsedRedeemAmount as ParsedSendAmount } from "./redeem";

export { formatDusdInput, parseDusdInput } from "./redeem";

export type RecipientIssue = "empty" | "invalid" | "zero-address" | "self";

export type ParsedRecipient =
  | { ok: true; address: `0x${string}` }
  | { ok: false; issue: RecipientIssue };

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

/**
 * Validate a recipient address without checksum anxiety: a real 20-byte hex
 * address is accepted in any case, then normalised to its checksummed form.
 * Sending to yourself and to the zero address are rejected with their own copy.
 */
export function parseRecipient(raw: string, sender?: string): ParsedRecipient {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: false, issue: "empty" };
  if (!isAddress(trimmed, { strict: false })) {
    return { ok: false, issue: "invalid" };
  }
  if (trimmed.toLowerCase() === ZERO_ADDRESS) {
    return { ok: false, issue: "zero-address" };
  }
  if (sender && trimmed.toLowerCase() === sender.toLowerCase()) {
    return { ok: false, issue: "self" };
  }
  return { ok: true, address: trimmed as `0x${string}` };
}

export function recipientIssueMessage(issue: RecipientIssue): string | null {
  switch (issue) {
    case "empty":
      return null;
    case "invalid":
      return "Enter a valid 0x address (42 characters).";
    case "zero-address":
      return "The zero address cannot receive dUSD.";
    case "self":
      return "This is your own address. Enter a different recipient.";
  }
}

/** The sender must hold the full amount; transfers do not pull from the vault. */
export function isOverBalance(
  amount: bigint,
  balance: bigint | undefined,
): boolean {
  return balance !== undefined && amount > balance;
}

export type SendErrorName =
  | "InsufficientBalance"
  | "NotCompliant"
  | "Paused"
  | "ZeroAmount"
  | "UserRejected"
  | "Unknown";

export function sendErrorName(error: unknown): SendErrorName {
  if (typeof error === "object" && error !== null) {
    const candidate = error as { name?: string; message?: string };
    if (candidate.name === "UserRejectedRequestError") return "UserRejected";

    const match = candidate.message?.match(
      /\b(ERC20InsufficientBalance|InsufficientBalance|TransferNotCompliant|EnforcedPause|ZeroAmount)\b/,
    );
    switch (match?.[1]) {
      case "ERC20InsufficientBalance":
      case "InsufficientBalance":
        return "InsufficientBalance";
      case "TransferNotCompliant":
        return "NotCompliant";
      case "EnforcedPause":
        return "Paused";
      case "ZeroAmount":
        return "ZeroAmount";
      default:
        return "Unknown";
    }
  }

  return "Unknown";
}

export function sendErrorMessage(error: unknown): string {
  switch (sendErrorName(error)) {
    case "InsufficientBalance":
      return "You do not have enough dUSD for this transfer.";
    case "NotCompliant":
      return "This transfer is blocked by the compliance policy: both sender and recipient must be allowed.";
    case "Paused":
      return "dUSD is paused, so transfers are blocked until it is unpaused.";
    case "ZeroAmount":
      return "Enter an amount greater than zero.";
    case "UserRejected":
      return "You rejected the transaction in your wallet.";
    default:
      return error instanceof Error ? error.message : "The transfer failed.";
  }
}

/**
 * `wallet_watchAsset` request for the active deployment's dUSD token. The
 * address comes from the deployment manifest, never from component code.
 */
export function watchAssetParams(address: `0x${string}`) {
  return {
    type: "ERC20" as const,
    options: {
      address,
      symbol: "dUSD",
      decimals: 18,
    },
  };
}
