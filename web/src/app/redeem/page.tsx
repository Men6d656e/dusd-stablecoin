import { RedeemPanel } from "@/components/RedeemPanel";
import { activeNetworkConfig } from "@/lib/networks";

export default function RedeemPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Redeem</h1>
        <p className="text-muted-foreground">
          Burn dUSD and release mUSDC 1:1 from the vault on{" "}
          {activeNetworkConfig.label}. If the controller does not already have
          enough allowance, the first transaction approves it; the second
          redeems. Both are simulated before your wallet opens, and compliance
          and the whole-dUSD scale check run on-chain before any funds move.
        </p>
      </div>
      <RedeemPanel />
      <div className="rounded-md border border-border p-4 text-xs text-muted-foreground ">
        <p className="font-medium text-foreground">What happens on-chain</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            <code className="font-mono">
              dUSD.approve(controller, dusdAmount)
            </code>{" "}
            — burnFrom consumes an allowance, so the controller is the spender
            here, the opposite of mint.
          </li>
          <li>
            <code className="font-mono">controller.redeem(dusdAmount)</code> —
            compliance check, whole-dUSD scale check,{" "}
            <code className="font-mono">dUSD.burnFrom</code>, then the vault
            releases the matching mUSDC.
          </li>
          <li>
            The amount must be a multiple of the controller scale (0.000001
            dUSD). Dust reverts with{" "}
            <code className="font-mono">NotMultipleOfScale</code>, so no dust is
            created or destroyed.
          </li>
        </ol>
      </div>
    </section>
  );
}
