import { isAddress } from "viem";

export type LookupIssue = "empty" | "invalid";

export type ParsedLookup =
  | { ok: true; address: `0x${string}` }
  | { ok: false; issue: LookupIssue };

/** Any 20-byte hex address can be looked up, including the zero address. */
export function parseLookupAddress(raw: string): ParsedLookup {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: false, issue: "empty" };
  if (!isAddress(trimmed, { strict: false })) {
    return { ok: false, issue: "invalid" };
  }
  return { ok: true, address: trimmed as `0x${string}` };
}

export function lookupIssueMessage(issue: LookupIssue): string | null {
  switch (issue) {
    case "empty":
      return null;
    case "invalid":
      return "Enter a valid 0x address (42 characters).";
  }
}

export type ComplianceInputs = {
  allowed: boolean;
  allowlisted: boolean;
  blocked: boolean;
  jurisdictionCode: number;
  jurisdictionAllowed: boolean;
  allowlistEnabled: boolean;
  jurisdictionCheckEnabled: boolean;
};

/**
 * Reproduce the contract's `isAllowed` rule order (CompliancePolicy.sol):
 * zero address, then block, then allowlist mode, then jurisdiction check.
 * Every matching reason is returned so the page can explain the verdict.
 */
export function complianceReasons(input: ComplianceInputs): string[] {
  const reasons: string[] = [];
  if (input.blocked) reasons.push("Address is blocked.");
  if (input.allowlistEnabled && !input.allowlisted) {
    reasons.push("Allowlist mode is on and this address is not allowlisted.");
  }
  if (input.jurisdictionCheckEnabled) {
    if (input.jurisdictionCode === 0) {
      reasons.push(
        "Jurisdiction check is on and this address has no country code recorded.",
      );
    } else if (!input.jurisdictionAllowed) {
      reasons.push(
        `Jurisdiction check is on and code ${input.jurisdictionCode} is not allowed.`,
      );
    }
  }
  return reasons;
}

export function complianceVerdict(
  input: ComplianceInputs,
): "Allowed" | "Denied" {
  return input.allowed ? "Allowed" : "Denied";
}

export function formatJurisdiction(code: number): string {
  return code === 0 ? "Not recorded" : String(code);
}

export function modeLabel(enabled: boolean): string {
  return enabled ? "On" : "Off";
}
