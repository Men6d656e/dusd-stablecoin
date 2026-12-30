"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useBlockNumber } from "wagmi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useReadDUsdPaused,
  useReadDUsdTotalSupply,
  useReadReserveVaultSurplus,
  useReadReserveVaultTotalAssets,
  useReadReserveVaultTotalDeposits,
} from "@/generated/contracts";
import { contracts } from "@/lib/contracts";
import { formatCollateral, formatDusd } from "@/lib/format";
import { activeNetworkConfig } from "@/lib/networks";
import {
  coverageBps,
  formatBps,
  isFullyBacked,
  reserveStatusLabel,
  shortfall,
} from "@/lib/reserves";

/**
 * W8 reserves: a read-only view of the vault and supply. No wallet is needed.
 * Every read is block-keyed with `keepPreviousData`, so new blocks refresh the
 * values without unmounting the grid.
 */
export function ReservesPanel() {
  const { data: blockNumber } = useBlockNumber({ watch: true });
  const ready = blockNumber !== undefined;

  const assets = useReadReserveVaultTotalAssets({
    address: contracts.ReserveVault,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const totalDeposits = useReadReserveVaultTotalDeposits({
    address: contracts.ReserveVault,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const surplus = useReadReserveVaultSurplus({
    address: contracts.ReserveVault,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const supply = useReadDUsdTotalSupply({
    address: contracts.dUSD,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const paused = useReadDUsdPaused({
    address: contracts.dUSD,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });

  const reads = [assets, totalDeposits, surplus, supply, paused];
  const error = reads.find((read) => read.error)?.error;

  const hasData = reads.some((read) => read.data !== undefined);
  const isInitialLoading = !hasData;
  const isUpdating = ready && hasData && reads.some((read) => read.isFetching);

  if (error && !hasData) {
    return (
      <p className="text-red-600" data-testid="reserves-error">
        {error.message}
      </p>
    );
  }

  const assetValue = assets.data ?? BigInt(0);
  const supplyValue = supply.data ?? BigInt(0);
  const ratio = coverageBps(assetValue, supplyValue);
  const backed = isFullyBacked(assetValue, supplyValue);
  const gap = shortfall(assetValue, supplyValue);

  const rows = [
    {
      label: "Vault collateral (mUSDC)",
      value: formatCollateral(assetValue),
      testId: "reserves-assets",
    },
    {
      label: "dUSD total supply",
      value: formatDusd(supplyValue),
      testId: "reserves-supply",
    },
    {
      label: "Total deposits (mUSDC)",
      value: formatCollateral(totalDeposits.data ?? BigInt(0)),
      testId: "reserves-deposits",
    },
    {
      label: "Surplus (mUSDC)",
      value: formatCollateral(surplus.data ?? BigInt(0)),
      testId: "reserves-surplus",
    },
    {
      label: "Backing ratio",
      value: formatBps(ratio),
      testId: "reserves-ratio",
    },
    {
      label: "Reserve status",
      value: reserveStatusLabel(assetValue, supplyValue),
      testId: "reserves-status",
    },
  ];

  return (
    <div className="space-y-6" data-testid="reserves-panel">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-xs text-neutral-500">
          dUSD is {paused.data === true ? "paused" : "active"} on{" "}
          {activeNetworkConfig.label}.
        </p>
        {isUpdating ? (
          <p
            data-testid="reserves-updating"
            className="text-xs text-neutral-500"
            aria-live="polite"
          >
            Updating…
          </p>
        ) : null}
      </div>

      {isInitialLoading ? (
        <p className="text-neutral-500">Reading chain…</p>
      ) : (
        <>
          <div
            className={`rounded-md border p-4 text-sm ${
              backed
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                : "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
            }`}
            data-testid="reserves-invariant"
          >
            {backed
              ? "Invariant holds: totalSupply ≤ vault.totalAssets. Every dUSD is backed 1:1 by mUSDC in the vault."
              : `Invariant broken: supply exceeds collateral by ${formatDusd(gap)} dUSD.`}
          </div>

          <div
            data-testid="reserves-grid"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {rows.map((row) => (
              <Card key={row.label}>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-neutral-500">
                    {row.label}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="font-mono text-2xl" data-testid={row.testId}>
                    {row.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {error && hasData ? (
        <p className="text-sm text-red-600">
          The last refresh failed; showing the previous block. {error.message}
        </p>
      ) : null}

      <div className="rounded-md border border-neutral-200 p-4 text-xs text-neutral-600 dark:border-neutral-800">
        <p>
          Values from {activeNetworkConfig.label} block{" "}
          <span data-testid="reserves-block" className="font-mono">
            {blockNumber?.toString() ?? "…"}
          </span>
          . Reproduce them with:
        </p>
        <pre className="mt-2 overflow-x-auto font-mono">
          {`cast call ${contracts.ReserveVault} "totalAssets()(uint256)" --rpc-url ${activeNetworkConfig.defaultRpcUrl} --block ${blockNumber?.toString() ?? "<block>"}\ncast call ${contracts.dUSD} "totalSupply()(uint256)" --rpc-url ${activeNetworkConfig.defaultRpcUrl} --block ${blockNumber?.toString() ?? "<block>"}`}
        </pre>
      </div>
    </div>
  );
}
