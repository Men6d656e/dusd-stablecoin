"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Address } from "viem";
import {
  useBlockNumber,
  useConnection,
  useWaitForTransactionReceipt,
} from "wagmi";
import { type TxState, TxStatus } from "@/components/TxStatus";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useReadCompliancePolicyIsAllowed,
  useReadDUsdAllowance,
  useReadDUsdBalanceOf,
  useReadDUsdPaused,
  useReadDUsdTotalSupply,
  useReadMintRedeemControllerScale,
  useReadMockUsdcBalanceOf,
  useReadReserveVaultDeposits,
  useReadReserveVaultTotalAssets,
  useSimulateDUsdApprove,
  useSimulateMintRedeemControllerRedeem,
  useWriteDUsdApprove,
  useWriteMintRedeemControllerRedeem,
} from "@/generated/contracts";
import { contracts } from "@/lib/contracts";
import { formatCollateral, formatDusd } from "@/lib/format";
import { activeChain, activeNetworkConfig } from "@/lib/networks";
import {
  collateralForDusd,
  DEFAULT_CONTROLLER_SCALE,
  formatDusdInput,
  isWholeDusd,
  needsApproval,
  parseDusdInput,
  previewBackingRatioBps,
  redeemAmountIssueMessage,
  redeemErrorMessage,
} from "@/lib/redeem";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

/**
 * W6 money path. Two transactions, in this order:
 *
 *   1. dUSD.approve(controller, dusdAmount) — burnFrom consumes an allowance,
 *      so here the controller is the spender (the opposite of mint, where the
 *      vault is the spender).
 *   2. controller.redeem(dusdAmount) — compliance and scale checks, burnFrom,
 *      then the vault releases the matching mUSDC.
 *
 * Both transactions are simulated before the button enables and each keeps its
 * own status strip, so the two explorer links stay separately auditable.
 */
export function RedeemPanel() {
  const { address, isConnected, chainId } = useConnection();
  const { data: blockNumber } = useBlockNumber({ watch: true });

  const onRightChain = chainId === activeChain.id;
  const account = (address ?? ZERO_ADDRESS) as Address;
  const ready = Boolean(address) && onRightChain && blockNumber !== undefined;

  const [amountInput, setAmountInput] = useState("");
  const [redeemed, setRedeemed] = useState<{ collateral: bigint } | null>(null);
  const [pendingRedeem, setPendingRedeem] = useState<{
    collateral: bigint;
  } | null>(null);
  const [settledApproveHash, setSettledApproveHash] = useState<string | null>(
    null,
  );
  const [settledRedeemHash, setSettledRedeemHash] = useState<string | null>(
    null,
  );

  const dusdBalance = useReadDUsdBalanceOf({
    address: contracts.dUSD,
    args: [account],
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const musdcBalance = useReadMockUsdcBalanceOf({
    address: contracts.MockUSDC,
    args: [account],
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const allowance = useReadDUsdAllowance({
    address: contracts.dUSD,
    args: [account, contracts.MintRedeemController],
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const vaultDeposit = useReadReserveVaultDeposits({
    address: contracts.ReserveVault,
    args: [account],
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const supply = useReadDUsdTotalSupply({
    address: contracts.dUSD,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const assets = useReadReserveVaultTotalAssets({
    address: contracts.ReserveVault,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const paused = useReadDUsdPaused({
    address: contracts.dUSD,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const scaleRead = useReadMintRedeemControllerScale({
    address: contracts.MintRedeemController,
    query: { enabled: ready },
  });
  const allowed = useReadCompliancePolicyIsAllowed({
    address: contracts.CompliancePolicy,
    args: [account],
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });

  const parsed = parseDusdInput(amountInput);
  const amount = parsed.ok ? parsed.value : BigInt(0);
  const scale = scaleRead.data ?? DEFAULT_CONTROLLER_SCALE;
  const balanceValue = dusdBalance.data;
  const overBalance =
    parsed.ok && balanceValue !== undefined && amount > balanceValue;
  const whole = parsed.ok && isWholeDusd(amount, scale);
  const policyAllowed = allowed.data === true;
  const isPaused = paused.data === true;
  const approvalNeeded =
    parsed.ok && needsApproval(allowance.data ?? BigInt(0), amount);

  const approveSimulation = useSimulateDUsdApprove({
    address: contracts.dUSD,
    args: [contracts.MintRedeemController, amount],
    query: {
      enabled:
        ready &&
        parsed.ok &&
        whole &&
        !overBalance &&
        policyAllowed &&
        !isPaused &&
        approvalNeeded,
    },
  });
  const redeemSimulation = useSimulateMintRedeemControllerRedeem({
    address: contracts.MintRedeemController,
    args: [amount],
    query: {
      enabled:
        ready &&
        parsed.ok &&
        whole &&
        !overBalance &&
        policyAllowed &&
        !isPaused &&
        !approvalNeeded,
    },
  });

  const approveWrite = useWriteDUsdApprove();
  const approveReceipt = useWaitForTransactionReceipt({
    hash: approveWrite.data,
  });
  const redeemWrite = useWriteMintRedeemControllerRedeem();
  const redeemReceipt = useWaitForTransactionReceipt({
    hash: redeemWrite.data,
  });

  const approveError =
    approveWrite.error ?? approveReceipt.error ?? approveSimulation.error;
  const redeemError =
    redeemWrite.error ?? redeemReceipt.error ?? redeemSimulation.error;
  // A failed allowance, pause or policy read must not be guessed at.
  const actionReadError = allowance.error ?? allowed.error ?? paused.error;

  const busy =
    approveWrite.isPending ||
    approveReceipt.isLoading ||
    redeemWrite.isPending ||
    redeemReceipt.isLoading;

  const approveState: TxState = approveReceipt.isSuccess
    ? "confirmed"
    : approveError
      ? "failed"
      : approveWrite.isPending
        ? "wallet"
        : approveWrite.data
          ? "pending"
          : "idle";

  const redeemState: TxState = redeemReceipt.isSuccess
    ? "confirmed"
    : redeemError
      ? "failed"
      : redeemWrite.isPending
        ? "wallet"
        : redeemWrite.data
          ? "pending"
          : "idle";

  // A confirmed approval changes what step 2 is allowed to do.
  useEffect(() => {
    if (
      approveReceipt.isSuccess &&
      approveWrite.data &&
      approveWrite.data !== settledApproveHash
    ) {
      setSettledApproveHash(approveWrite.data);
      void allowance.refetch();
      void dusdBalance.refetch();
    }
  }, [
    approveReceipt.isSuccess,
    approveWrite.data,
    settledApproveHash,
    allowance.refetch,
    dusdBalance.refetch,
  ]);

  // A confirmed redeem resets the form and refreshes every number on the page.
  useEffect(() => {
    if (
      redeemReceipt.isSuccess &&
      redeemWrite.data &&
      redeemWrite.data !== settledRedeemHash
    ) {
      setSettledRedeemHash(redeemWrite.data);
      setRedeemed(pendingRedeem);
      setPendingRedeem(null);
      setAmountInput("");
      void dusdBalance.refetch();
      void musdcBalance.refetch();
      void allowance.refetch();
      void supply.refetch();
      void assets.refetch();
      void vaultDeposit.refetch();
    }
  }, [
    redeemReceipt.isSuccess,
    redeemWrite.data,
    settledRedeemHash,
    pendingRedeem,
    dusdBalance.refetch,
    musdcBalance.refetch,
    allowance.refetch,
    supply.refetch,
    assets.refetch,
    vaultDeposit.refetch,
  ]);

  function onMax() {
    if (balanceValue === undefined) return;
    setAmountInput(formatDusdInput(balanceValue));
  }

  function onApprove() {
    if (!approveSimulation.data) return;
    approveWrite.mutate(approveSimulation.data.request);
  }

  function onRedeem() {
    if (!redeemSimulation.data) return;
    setPendingRedeem({ collateral: collateralForDusd(amount, scale) });
    redeemWrite.mutate(redeemSimulation.data.request);
  }

  if (!isConnected) {
    return (
      <p className="text-neutral-500">
        Connect a wallet to redeem dUSD for mUSDC.
      </p>
    );
  }

  if (!onRightChain) {
    return (
      <p className="text-red-600">
        Switch to {activeNetworkConfig.label} to redeem dUSD.
      </p>
    );
  }

  const issue = parsed.ok ? null : redeemAmountIssueMessage(parsed.issue);
  const notWhole = parsed.ok && !whole;
  const projectedRatio =
    parsed.ok && whole && assets.data !== undefined && supply.data !== undefined
      ? previewBackingRatioBps(assets.data, supply.data, amount, scale)
      : null;

  const actionDisabled =
    !parsed.ok ||
    notWhole ||
    overBalance ||
    !policyAllowed ||
    isPaused ||
    Boolean(actionReadError) ||
    busy ||
    (approvalNeeded
      ? approveSimulation.data === undefined
      : redeemSimulation.data === undefined);

  const actionLabel = !parsed.ok
    ? "Enter an amount"
    : notWhole
      ? "Amount has dust"
      : overBalance
        ? "Amount exceeds balance"
        : allowed.data === false
          ? "Address not allowed"
          : isPaused
            ? "dUSD is paused"
            : approvalNeeded
              ? `Approve ${formatDusdInput(amount)} dUSD`
              : `Redeem ${formatDusdInput(amount)} dUSD`;

  // After a redeem the form is empty; typing the next amount starts a new cycle.
  const showStatuses = redeemed === null || amountInput.trim() === "";

  return (
    <div className="space-y-6" data-testid="redeem-panel">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Your dUSD
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl" data-testid="redeem-dusd-balance">
              {balanceValue !== undefined ? formatDusd(balanceValue) : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Your mUSDC
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className="font-mono text-2xl"
              data-testid="redeem-musdc-balance"
            >
              {musdcBalance.data !== undefined
                ? formatCollateral(musdcBalance.data)
                : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Controller allowance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl" data-testid="redeem-allowance">
              {allowance.data !== undefined ? formatDusd(allowance.data) : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Your vault deposit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl">
              {vaultDeposit.data !== undefined
                ? formatCollateral(vaultDeposit.data)
                : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Backing after redeem
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl">
              {projectedRatio !== null
                ? `${(Number(projectedRatio) / 100).toFixed(2)}%`
                : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <div className="space-y-1">
          <label htmlFor="redeem-amount" className="text-sm font-medium">
            Amount (dUSD)
          </label>
          <div className="flex items-center gap-2">
            <Input
              id="redeem-amount"
              data-testid="redeem-amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="100.00"
              value={amountInput}
              aria-invalid={issue !== null || notWhole || overBalance}
              aria-describedby="redeem-amount-help"
              onChange={(event) => setAmountInput(event.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onMax}
              disabled={!balanceValue}
            >
              Max
            </Button>
          </div>
          <p
            id="redeem-amount-help"
            className={`text-xs ${issue || notWhole || overBalance ? "text-red-600" : "text-neutral-500"}`}
          >
            {issue ??
              (notWhole
                ? redeemAmountIssueMessage("not-whole-dusd")
                : overBalance && balanceValue !== undefined
                  ? `You only have ${formatDusd(balanceValue)} dUSD.`
                  : "1 dUSD redeems 1 mUSDC. Redeem in steps of 0.000001 dUSD.")}
          </p>
        </div>

        {allowed.data === false ? (
          <p className="text-sm text-red-600" data-testid="redeem-policy-error">
            This address is not allowed by the compliance policy, so it cannot
            redeem dUSD. Ask the policy admin to allowlist it.
          </p>
        ) : null}

        {actionReadError ? (
          <p className="text-sm text-red-600" data-testid="redeem-read-error">
            Could not read the allowance, pause or compliance policy:{" "}
            {actionReadError.message}
          </p>
        ) : null}

        <Button
          onClick={approvalNeeded ? onApprove : onRedeem}
          disabled={actionDisabled}
          data-testid="redeem-action"
        >
          {actionLabel}
        </Button>

        <p className="text-xs text-neutral-500">
          {approvalNeeded
            ? "Step 1 of 2 — approve the controller to burn dUSD. burnFrom consumes an allowance, so the controller is the spender."
            : "Step 2 of 2 — burn dUSD and release the matching mUSDC from the vault. Compliance and the 0.000001 dUSD step check run on-chain first."}
        </p>

        <TxStatus
          state={showStatuses ? approveState : "idle"}
          hash={approveWrite.data}
          error={approveError ? redeemErrorMessage(approveError) : undefined}
          labels={{
            wallet: "Confirm the approval in your wallet…",
            pending: "Approval submitted — waiting for the block…",
            confirmed: "Approval confirmed. The redeem button is ready.",
            failed: "Approval failed.",
          }}
        />

        <TxStatus
          state={showStatuses ? redeemState : "idle"}
          hash={redeemWrite.data}
          error={redeemError ? redeemErrorMessage(redeemError) : undefined}
          labels={{
            wallet: "Confirm the redeem in your wallet…",
            pending: "Redeem submitted — waiting for the block…",
            confirmed:
              redeemed !== null
                ? `Redeemed for ${formatCollateral(redeemed.collateral)} mUSDC. dUSD was burned.`
                : "Redeem confirmed.",
            failed: "Redeem failed.",
          }}
        />
      </div>
    </div>
  );
}
