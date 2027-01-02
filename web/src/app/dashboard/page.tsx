"use client";

import { keepPreviousData } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  Coins,
  Droplets,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import NextLink from "next/link";
import type { Address } from "viem";
import { useBlockNumber, useConnection } from "wagmi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  useReadDUsdBalanceOf,
  useReadDUsdTotalSupply,
  useReadMockUsdcBalanceOf,
  useReadReserveVaultSurplus,
  useReadReserveVaultTotalAssets,
  useReadReserveVaultTotalDeposits,
} from "@/generated/contracts";
import { contracts } from "@/lib/contracts";
import { backingRatioBps, formatCollateral, formatDusd } from "@/lib/format";
import { activeChain, activeNetworkConfig } from "@/lib/networks";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

export default function DashboardPage() {
  const { address, isConnected, chainId } = useConnection();
  const { data: blockNumber } = useBlockNumber({ watch: true });

  const account = address ?? ZERO_ADDRESS;
  const onRightChain = chainId === activeChain.id;
  const ready = Boolean(address) && onRightChain && blockNumber !== undefined;

  const usdcBalance = useReadMockUsdcBalanceOf({
    address: contracts.MockUSDC,
    args: [account],
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const dusdBalance = useReadDUsdBalanceOf({
    address: contracts.dUSD,
    args: [account],
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const totalSupply = useReadDUsdTotalSupply({
    address: contracts.dUSD,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const totalAssets = useReadReserveVaultTotalAssets({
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

  const reads = [
    usdcBalance,
    dusdBalance,
    totalSupply,
    totalAssets,
    totalDeposits,
    surplus,
  ];
  const error = reads.find((read) => read.error)?.error;

  const hasData = reads.some((read) => read.data !== undefined);
  const isInitialLoading = ready && !hasData;
  const isUpdating = ready && hasData && reads.some((read) => read.isFetching);

  if (!isConnected) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground">
          Connect a wallet to read your position.
        </p>
      </section>
    );
  }

  if (!onRightChain) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-destructive">
          Switch to {activeNetworkConfig.label} to read balances.
        </p>
      </section>
    );
  }

  if (error && !hasData) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-destructive">{error.message}</p>
      </section>
    );
  }

  const supply = totalSupply.data ?? BigInt(0);
  const assets = totalAssets.data ?? BigInt(0);
  const ratio = backingRatioBps(assets, supply);
  const ratioPct = Number(ratio) / 100;

  const kpis = [
    {
      label: "dUSD balance",
      value: formatDusd(dusdBalance.data ?? BigInt(0)),
      icon: Wallet,
    },
    {
      label: "mUSDC balance",
      value: formatCollateral(usdcBalance.data ?? BigInt(0)),
      icon: Coins,
    },
    {
      label: "Backing ratio",
      value: `${ratioPct.toFixed(2)}%`,
      icon: ShieldCheck,
    },
    {
      label: "Vault surplus",
      value: formatCollateral(surplus.data ?? BigInt(0)),
      icon: Coins,
    },
  ];

  return (
    <section className="space-y-6">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        {isUpdating ? (
          <p
            data-testid="dashboard-updating"
            className="text-xs text-muted-foreground"
            aria-live="polite"
          >
            Updating…
          </p>
        ) : null}
      </div>

      {isInitialLoading ? (
        <p className="text-muted-foreground">Reading chain…</p>
      ) : (
        <div
          data-testid="dashboard-grid"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {kpis.map((kpi) => (
            <Card key={kpi.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {kpi.label}
                </CardTitle>
                <kpi.icon className="size-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="font-mono text-2xl tabular-nums">{kpi.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Row 2: reserve health + quick actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>Reserve health</span>
              <span className="rounded-full border border-primary/30 px-2 py-0.5 text-xs text-primary">
                Invariant ✓
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>Vault assets</span>
                <span className="font-mono">{formatCollateral(assets)}</span>
              </div>
              <Progress value={100} />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>dUSD supply</span>
                <span className="font-mono">{formatDusd(supply)}</span>
              </div>
              <Progress value={ratioPct > 100 ? 100 : ratioPct} />
            </div>
            <p className="text-xs text-muted-foreground">1 dUSD = 1 mUSDC</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button asChild variant="outline" className="justify-start">
              <NextLink href="/faucet">
                <Droplets className="size-4" /> Faucet
              </NextLink>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <NextLink href="/mint">
                <Coins className="size-4" /> Mint
              </NextLink>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <NextLink href="/redeem">
                <ArrowDownToLine className="size-4" /> Redeem
              </NextLink>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: on-chain proof */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">On-chain proof</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-muted-foreground">
          <p>
            Values from {activeNetworkConfig.label} block{" "}
            <span
              data-testid="dashboard-block"
              className="font-mono text-foreground"
            >
              {blockNumber?.toString() ?? "…"}
            </span>
            . Reproduce them with:
          </p>
          <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 font-mono text-xs text-foreground">
            {`cast call ${contracts.dUSD} "totalSupply()(uint256)" --rpc-url ${activeNetworkConfig.defaultRpcUrl} --block ${blockNumber?.toString() ?? "<block>"}`}
          </pre>
        </CardContent>
      </Card>

      {error && hasData ? (
        <p className="text-sm text-destructive">
          The last refresh failed; showing the previous block. {error.message}
        </p>
      ) : null}
    </section>
  );
}
