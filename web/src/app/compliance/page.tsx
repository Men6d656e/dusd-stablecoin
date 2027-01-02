import { CompliancePanel } from "@/components/CompliancePanel";
import { activeNetworkConfig } from "@/lib/networks";

export default function CompliancePage() {
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Compliance</h1>
        <p className="text-muted-foreground">
          Compliance explorer for the policy on {activeNetworkConfig.label}.
          Read the allowlist and jurisdiction switches, then look up any
          address: the panel calls the policy&apos;s view functions and explains
          the verdict with the same rule order the contract uses. No wallet is
          needed.
        </p>
      </div>
      <CompliancePanel />
      <div className="rounded-md border border-border p-4 text-xs text-muted-foreground ">
        <p className="font-medium text-foreground">The policy, in order</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>The zero address is never allowed.</li>
          <li>
            A blocked address is denied, always, even if it is allowlisted.
          </li>
          <li>While allowlist mode is on, only allowlisted addresses pass.</li>
          <li>
            While jurisdiction checking is on, only allowed ISO 3166-1 numeric
            country codes pass; no recorded code (zero) never passes.
          </li>
        </ol>
        <p className="mt-2">
          The policy stores only booleans and a country code per address — no
          names or documents. Enforcement lives on-chain: the controller checks
          mint and redeem, and the dUSD transfer hook checks both sides of every
          transfer.
        </p>
      </div>
    </section>
  );
}
