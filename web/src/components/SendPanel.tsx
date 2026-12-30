"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Address } from "viem";
import {
  useBlockNumber,
  useConnection,
  useWaitForTransactionReceipt,
  useWalletClient,
} from "wagmi";
import { type TxState, TxStatus } from "@/components/TxStatus";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useReadCompliancePolicyIsAllowed,
  useReadDUsdBalanceOf,
  useReadDUsdPaused,
  useSimulateDUsdTransfer,
  useWriteDUsdTransfer,
} from "@/generated/contracts";
import { contracts } from "@/lib/contracts";
import { formatDusd } from "@/lib/format";
import { activeChain, activeNetworkConfig } from "@/lib/networks";
import {
  formatDusdInput,
  isOverBalance,
  parseDusdInput,
  parseRecipient,
  recipientIssueMessage,
  sendErrorMessage,
  watchAssetParams,
} from "@/lib/send";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

/**
 * W7: send dUSD to any compliant address, and add dUSD to the wallet's token
 * list. A transfer is one simulated transaction: the token's compliance hook
 * checks both sides on-chain, and the recipient pre-check here is advisory.
 */
export function SendPanel() {
  const { address, isConnected, chainId } = useConnection();
  const { data: walletClient } = useWalletClient();
  const { data: blockNumber } = useBlockNumber({ watch: true });

  const onRightChain = chainId === activeChain.id;
  const account = (address ?? ZERO_ADDRESS) as Address;
  const ready = Boolean(address) && onRightChain && blockNumber !== undefined;

  const [recipientInput, setRecipientInput] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [sent, setSent] = useState<{
    amount: bigint;
    to: string;
  } | null>(null);
  const [pendingSend, setPendingSend] = useState<{
    amount: bigint;
    to: string;
  } | null>(null);
  const [settledHash, setSettledHash] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const recipient = parseRecipient(recipientInput, address);
  const recipientAddress = recipient.ok ? recipient.address : undefined;

  const balance = useReadDUsdBalanceOf({
    address: contracts.dUSD,
    args: [account],
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const paused = useReadDUsdPaused({
    address: contracts.dUSD,
    blockNumber,
    query: { enabled: ready, placeholderData: keepPreviousData },
  });
  const recipientAllowed = useReadCompliancePolicyIsAllowed({
    address: contracts.CompliancePolicy,
    args: [recipientAddress ?? ZERO_ADDRESS],
    blockNumber,
    query: {
      enabled: ready && recipientAddress !== undefined,
      placeholderData: keepPreviousData,
    },
  });

  const parsed = parseDusdInput(amountInput);
  const amount = parsed.ok ? parsed.value : BigInt(0);
  const overBalance = parsed.ok && isOverBalance(amount, balance.data);
  const policyAllowed = recipientAllowed.data === true;
  const isPaused = paused.data === true;

  const simulation = useSimulateDUsdTransfer({
    address: contracts.dUSD,
    args: [recipientAddress ?? ZERO_ADDRESS, amount],
    query: {
      enabled:
        ready &&
        recipientAddress !== undefined &&
        parsed.ok &&
        !overBalance &&
        policyAllowed &&
        !isPaused,
    },
  });

  const write = useWriteDUsdTransfer();
  const receipt = useWaitForTransactionReceipt({ hash: write.data });

  const sendError = write.error ?? receipt.error ?? simulation.error;
  const actionReadError =
    balance.error ?? paused.error ?? recipientAllowed.error;
  const busy = write.isPending || receipt.isLoading;

  const state: TxState = receipt.isSuccess
    ? "confirmed"
    : sendError
      ? "failed"
      : write.isPending
        ? "wallet"
        : write.data
          ? "pending"
          : "idle";

  useEffect(() => {
    if (receipt.isSuccess && write.data && write.data !== settledHash) {
      setSettledHash(write.data);
      setSent(pendingSend);
      setPendingSend(null);
      setRecipientInput("");
      setAmountInput("");
      void balance.refetch();
    }
  }, [
    receipt.isSuccess,
    write.data,
    settledHash,
    pendingSend,
    balance.refetch,
  ]);

  function onMax() {
    if (balance.data === undefined) return;
    setAmountInput(formatDusdInput(balance.data));
  }

  function onSend() {
    if (!simulation.data || !recipientAddress) return;
    setPendingSend({ amount, to: recipientAddress });
    write.mutate(simulation.data.request);
  }

  async function onAddToWallet() {
    if (!walletClient) {
      toast.error("Connect a wallet to add dUSD to its token list.");
      return;
    }
    setAdding(true);
    try {
      await walletClient.watchAsset(watchAssetParams(contracts.dUSD));
      toast.success("dUSD added to your wallet");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The wallet did not add dUSD.",
      );
    } finally {
      setAdding(false);
    }
  }

  if (!isConnected) {
    return (
      <p className="text-neutral-500">
        Connect a wallet to send dUSD or add it to your wallet.
      </p>
    );
  }

  if (!onRightChain) {
    return (
      <p className="text-red-600">
        Switch to {activeNetworkConfig.label} to send dUSD.
      </p>
    );
  }

  const recipientIssue = recipient.ok
    ? null
    : recipientIssueMessage(recipient.issue);
  const amountIssue = parsed.ok ? null : parsed.issue;
  const showStatuses = sent === null || amountInput.trim() === "";

  const actionDisabled =
    !recipient.ok ||
    !parsed.ok ||
    overBalance ||
    !policyAllowed ||
    isPaused ||
    Boolean(actionReadError) ||
    busy ||
    simulation.data === undefined;

  const actionLabel = !recipient.ok
    ? recipient.issue === "empty"
      ? "Enter a recipient"
      : recipient.issue === "invalid"
        ? "Invalid recipient"
        : recipient.issue === "zero-address"
          ? "Zero address"
          : "Self address"
    : !parsed.ok
      ? "Enter an amount"
      : overBalance
        ? "Amount exceeds balance"
        : recipientAllowed.data === false
          ? "Recipient not allowed"
          : isPaused
            ? "dUSD is paused"
            : `Send ${formatDusdInput(amount)} dUSD`;

  return (
    <div className="space-y-6" data-testid="send-panel">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Your dUSD
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl" data-testid="send-dusd-balance">
              {balance.data !== undefined ? formatDusd(balance.data) : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-neutral-500">
              Recipient status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className="font-mono text-xl"
              data-testid="send-recipient-status"
            >
              {!recipient.ok
                ? "—"
                : recipientAllowed.data === undefined
                  ? "…"
                  : recipientAllowed.data
                    ? "Allowed"
                    : "Blocked by policy"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <div className="space-y-1">
          <label htmlFor="send-recipient" className="text-sm font-medium">
            Recipient
          </label>
          <Input
            id="send-recipient"
            data-testid="send-recipient"
            autoComplete="off"
            spellCheck={false}
            placeholder="0x…"
            value={recipientInput}
            aria-invalid={recipientIssue !== null}
            aria-describedby="send-recipient-help"
            onChange={(event) => setRecipientInput(event.target.value)}
          />
          <p
            id="send-recipient-help"
            className={`text-xs ${recipientIssue ? "text-red-600" : "text-neutral-500"}`}
          >
            {recipientIssue ??
              "Both the sender and the recipient must pass the compliance policy."}
          </p>
        </div>

        <div className="space-y-1">
          <label htmlFor="send-amount" className="text-sm font-medium">
            Amount (dUSD)
          </label>
          <div className="flex items-center gap-2">
            <Input
              id="send-amount"
              data-testid="send-amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="10.00"
              value={amountInput}
              aria-invalid={amountIssue !== null || overBalance}
              aria-describedby="send-amount-help"
              onChange={(event) => setAmountInput(event.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onMax}
              disabled={!balance.data}
            >
              Max
            </Button>
          </div>
          <p
            id="send-amount-help"
            className={`text-xs ${amountIssue || overBalance ? "text-red-600" : "text-neutral-500"}`}
          >
            {amountIssue === "empty"
              ? "1 dUSD = 1 DEMO-USD. dUSD has 18 decimals."
              : amountIssue === "invalid"
                ? "Enter a number, for example 10."
                : amountIssue === "too-many-decimals"
                  ? "dUSD has 18 decimals — use at most 18 digits after the point."
                  : amountIssue === "zero"
                    ? "Enter an amount greater than zero."
                    : overBalance && balance.data !== undefined
                      ? `You only have ${formatDusd(balance.data)} dUSD.`
                      : "1 dUSD = 1 DEMO-USD. dUSD has 18 decimals."}
          </p>
        </div>

        {recipientAllowed.data === false ? (
          <p className="text-sm text-red-600" data-testid="send-policy-error">
            This recipient is not allowed by the compliance policy, so it cannot
            receive dUSD. Ask the policy admin to allowlist it.
          </p>
        ) : null}

        {actionReadError ? (
          <p className="text-sm text-red-600" data-testid="send-read-error">
            Could not read the balance, pause or compliance policy:{" "}
            {actionReadError.message}
          </p>
        ) : null}

        <Button
          onClick={onSend}
          disabled={actionDisabled}
          data-testid="send-action"
        >
          {actionLabel}
        </Button>

        <p className="text-xs text-neutral-500">
          One transaction:{" "}
          <code className="font-mono">dUSD.transfer(recipient, amount)</code>.
          The token checks compliance on both sides on-chain before the balance
          moves.
        </p>

        <TxStatus
          state={showStatuses ? state : "idle"}
          hash={write.data}
          error={sendError ? sendErrorMessage(sendError) : undefined}
          labels={{
            wallet: "Confirm the transfer in your wallet…",
            pending: "Transfer submitted — waiting for the block…",
            confirmed:
              sent !== null
                ? `Sent ${formatDusdInput(sent.amount)} dUSD to ${sent.to.slice(0, 6)}…${sent.to.slice(-4)}.`
                : "Transfer confirmed.",
            failed: "Transfer failed.",
          }}
        />
      </div>

      <div className="rounded-md border border-neutral-200 p-4 text-xs text-neutral-600 dark:border-neutral-800">
        <p className="font-medium text-neutral-800 dark:text-neutral-200">
          Add dUSD to your wallet
        </p>
        <p className="mt-1">
          Asks the wallet to watch{" "}
          <span className="font-mono">{contracts.dUSD}</span> as an ERC-20 token
          with 18 decimals. The address comes from the{" "}
          {activeNetworkConfig.label} deployment.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={onAddToWallet}
          disabled={adding}
          data-testid="add-to-wallet"
        >
          {adding ? "Adding…" : "Add dUSD to wallet"}
        </Button>
      </div>
    </div>
  );
}
