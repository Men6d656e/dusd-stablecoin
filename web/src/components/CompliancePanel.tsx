"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import type { Address } from "viem";
import { useBlockNumber, useConnection } from "wagmi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useReadCompliancePolicyAllowlistEnabled,
  useReadCompliancePolicyIsAllowed,
  useReadCompliancePolicyIsAllowlisted,
  useReadCompliancePolicyIsBlocked,
  useReadCompliancePolicyJurisdictionAllowed,
  useReadCompliancePolicyJurisdictionCheckEnabled,
  useReadCompliancePolicyJurisdictionOf,
} from "@/generated/contracts";
import {
  complianceReasons,
  complianceVerdict,
  formatJurisdiction,
  lookupIssueMessage,
  modeLabel,
  parseLookupAddress,
} from "@/lib/compliance";
import { contracts } from "@/lib/contracts";
import { activeNetworkConfig } from "@/lib/networks";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

/**
 * W9 compliance explorer: read the policy's mode switches and look up any
 * address. Every read is a direct contract view; the rule order shown matches
 * CompliancePolicy.isAllowed, so the page explains the answer instead of just
 * printing a boolean. No wallet is needed.
 */
export function CompliancePanel() {
  const { address, isConnected } = useConnection();
  const { data: blockNumber } = useBlockNumber({ watch: true });
  const ready = blockNumber !== undefined;

  const [input, setInput] = useState("");
  const parsed = parseLookupAddress(input);
  const target = (parsed.ok ? parsed.address : ZERO_ADDRESS) as Address;
  const lookupReady = ready && parsed.ok;

  const allowlistEnabled = useReadCompliancePolicyAllowlistEnabled({
    address: contracts.CompliancePolicy,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const jurisdictionCheckEnabled =
    useReadCompliancePolicyJurisdictionCheckEnabled({
      address: contracts.CompliancePolicy,
      blockNumber,
      query: { enabled: ready, placeholderData: keepPreviousData },
    });

  const allowed = useReadCompliancePolicyIsAllowed({
    address: contracts.CompliancePolicy,
    args: [target],
    blockNumber,
    query: { enabled: lookupReady, placeholderData: keepPreviousData },
  });
  const allowlisted = useReadCompliancePolicyIsAllowlisted({
    address: contracts.CompliancePolicy,
    args: [target],
    blockNumber,
    query: { enabled: lookupReady, placeholderData: keepPreviousData },
  });
  const blocked = useReadCompliancePolicyIsBlocked({
    address: contracts.CompliancePolicy,
    args: [target],
    blockNumber,
    query: { enabled: lookupReady, placeholderData: keepPreviousData },
  });
  const jurisdiction = useReadCompliancePolicyJurisdictionOf({
    address: contracts.CompliancePolicy,
    args: [target],
    blockNumber,
    query: { enabled: lookupReady, placeholderData: keepPreviousData },
  });
  const jurisdictionCode = jurisdiction.data ?? 0;
  const jurisdictionAllowed = useReadCompliancePolicyJurisdictionAllowed({
    address: contracts.CompliancePolicy,
    args: [jurisdictionCode],
    blockNumber,
    query: {
      enabled:
        lookupReady &&
        jurisdiction.data !== undefined &&
        jurisdictionCode !== 0,
      placeholderData: keepPreviousData,
    },
  });

  const lookups = [allowed, allowlisted, blocked, jurisdiction];
  const lookupError = lookups.find((read) => read.error)?.error;
  const policyError = allowlistEnabled.error ?? jurisdictionCheckEnabled.error;
  const hasLookup =
    parsed.ok &&
    allowed.data !== undefined &&
    allowlisted.data !== undefined &&
    blocked.data !== undefined &&
    jurisdiction.data !== undefined;

  const issue = parsed.ok ? null : lookupIssueMessage(parsed.issue);
  const reasons =
    hasLookup &&
    allowlistEnabled.data !== undefined &&
    jurisdictionCheckEnabled.data !== undefined
      ? complianceReasons({
          allowed: allowed.data === true,
          allowlisted: allowlisted.data === true,
          blocked: blocked.data === true,
          jurisdictionCode,
          jurisdictionAllowed: jurisdictionAllowed.data === true,
          allowlistEnabled: allowlistEnabled.data === true,
          jurisdictionCheckEnabled: jurisdictionCheckEnabled.data === true,
        })
      : [];

  return (
    <div className="space-y-6" data-testid="compliance-panel">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Allowlist mode
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className="font-mono text-2xl"
              data-testid="compliance-allowlist-mode"
            >
              {allowlistEnabled.data === undefined
                ? "—"
                : modeLabel(allowlistEnabled.data)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Jurisdiction check
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className="font-mono text-2xl"
              data-testid="compliance-jurisdiction-mode"
            >
              {jurisdictionCheckEnabled.data === undefined
                ? "—"
                : modeLabel(jurisdictionCheckEnabled.data)}
            </p>
          </CardContent>
        </Card>
      </div>

      {policyError ? (
        <p
          className="text-sm text-red-600"
          data-testid="compliance-policy-error"
        >
          Could not read the policy settings: {policyError.message}
        </p>
      ) : null}

      <div className="space-y-2">
        <label htmlFor="compliance-address" className="text-sm font-medium">
          Look up an address
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="compliance-address"
            data-testid="compliance-address"
            autoComplete="off"
            spellCheck={false}
            placeholder="0x…"
            value={input}
            aria-invalid={issue !== null}
            aria-describedby="compliance-address-help"
            onChange={(event) => setInput(event.target.value)}
            className="max-w-xl font-mono"
          />
          {isConnected && address ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setInput(address)}
            >
              Use my address
            </Button>
          ) : null}
        </div>
        <p
          id="compliance-address-help"
          className={`text-xs ${issue ? "text-red-600" : "text-neutral-500"}`}
        >
          {issue ??
            `Reads isAllowed, isAllowlisted, isBlocked and jurisdictionOf from the ${activeNetworkConfig.label} policy.`}
        </p>
      </div>

      {lookupError ? (
        <p
          className="text-sm text-red-600"
          data-testid="compliance-lookup-error"
        >
          Could not read the compliance policy for this address:{" "}
          {lookupError.message}
        </p>
      ) : null}

      {hasLookup ? (
        <>
          <div
            className={`rounded-md border p-4 text-sm ${
              allowed.data === true
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                : "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
            }`}
            data-testid="compliance-verdict"
          >
            {complianceVerdict({
              allowed: allowed.data === true,
              allowlisted: allowlisted.data === true,
              blocked: blocked.data === true,
              jurisdictionCode,
              jurisdictionAllowed: jurisdictionAllowed.data === true,
              allowlistEnabled: allowlistEnabled.data === true,
              jurisdictionCheckEnabled: jurisdictionCheckEnabled.data === true,
            })}
            : this address {allowed.data === true ? "can" : "cannot"} use the
            dUSD system on {activeNetworkConfig.label}.
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-neutral-500">
                  isAllowed
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className="font-mono text-2xl"
                  data-testid="compliance-allowed"
                >
                  {allowed.data === true ? "true" : "false"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-neutral-500">
                  isAllowlisted
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className="font-mono text-2xl"
                  data-testid="compliance-allowlisted"
                >
                  {allowlisted.data === true ? "true" : "false"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-neutral-500">
                  isBlocked
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className="font-mono text-2xl"
                  data-testid="compliance-blocked"
                >
                  {blocked.data === true ? "true" : "false"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-neutral-500">
                  jurisdictionOf
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className="font-mono text-2xl"
                  data-testid="compliance-jurisdiction"
                >
                  {formatJurisdiction(jurisdictionCode)}
                </p>
              </CardContent>
            </Card>
          </div>

          <div
            className="rounded-md border border-neutral-200 p-4 text-sm text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
            data-testid="compliance-reasons"
          >
            {reasons.length === 0 ? (
              <p>
                No policy rule denies this address, so isAllowed returns true.
              </p>
            ) : (
              <ul className="list-disc space-y-1 pl-5">
                {reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
