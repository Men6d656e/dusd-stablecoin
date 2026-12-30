import { SendPanel } from "@/components/SendPanel";
import { activeNetworkConfig } from "@/lib/networks";

export default function SendPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Send</h1>
        <p className="text-neutral-500">
          Transfer dUSD to another address on {activeNetworkConfig.label}, or
          add dUSD to your wallet&apos;s token list. A transfer is one simulated
          transaction. The recipient is checked against the compliance policy
          before you send, and the token checks both sides on-chain.
        </p>
      </div>
      <SendPanel />
      <div className="rounded-md border border-neutral-200 p-4 text-xs text-neutral-600 dark:border-neutral-800">
        <p className="font-medium text-neutral-800 dark:text-neutral-200">
          What happens on-chain
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            <code className="font-mono">dUSD.transfer(recipient, amount)</code>{" "}
            — the transfer hook calls{" "}
            <code className="font-mono">COMPLIANCE.isAllowed</code> on both the
            sender and the recipient.
          </li>
          <li>
            A blocked side reverts with{" "}
            <code className="font-mono">TransferNotCompliant</code>; a paused
            token reverts with <code className="font-mono">EnforcedPause</code>.
          </li>
          <li>
            The address shown by &quot;Add dUSD to wallet&quot; comes from the
            active deployment manifest, never from component code.
          </li>
        </ol>
      </div>
    </section>
  );
}
