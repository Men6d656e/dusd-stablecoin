import { ReservesPanel } from "@/components/ReservesPanel";
import { activeNetworkConfig } from "@/lib/networks";

export default function ReservesPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Reserves</h1>
        <p className="text-neutral-500">
          Live proof of reserves on {activeNetworkConfig.label}. The vault holds
          mUSDC collateral and the dUSD token tracks supply; this page reads
          both from the chain every block and checks the reserve invariant{" "}
          <code className="font-mono">totalSupply ≤ vault.totalAssets</code>. No
          wallet is needed.
        </p>
      </div>
      <ReservesPanel />
      <div className="rounded-md border border-neutral-200 p-4 text-xs text-neutral-600 dark:border-neutral-800">
        <p className="font-medium text-neutral-800 dark:text-neutral-200">
          What the numbers mean
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <span className="font-medium">Vault collateral</span> is{" "}
            <code className="font-mono">ReserveVault.totalAssets()</code>, the
            mUSDC balance held by the vault contract.
          </li>
          <li>
            <span className="font-medium">dUSD total supply</span> is{" "}
            <code className="font-mono">dUSD.totalSupply()</code>, 18 decimals.
          </li>
          <li>
            <span className="font-medium">Total deposits</span> is the sum of
            per-account deposits tracked by the vault;{" "}
            <span className="font-medium">surplus</span> is any collateral above
            that ledger.
          </li>
          <li>
            Both values are real on-chain reads. The collateral itself is a mock
            token on a testnet — see the{" "}
            <a href="/transparency" className="underline underline-offset-2">
              transparency page
            </a>{" "}
            for what is real and what is simulated.
          </li>
        </ul>
      </div>
    </section>
  );
}
