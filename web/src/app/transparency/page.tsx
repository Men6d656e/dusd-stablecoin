import { deployment } from "@/lib/contracts";
import {
  activeNetwork,
  activeNetworkConfig,
  explorerAddressUrl,
  safetyLabel,
} from "@/lib/networks";

const REAL_VS_SIMULATED = [
  {
    layer: "Contracts, transactions, token balances",
    real: "Real on-chain code and transactions on the selected network.",
    simulated: "No — deployed bytecode runs for real.",
  },
  {
    layer: "Reserve vault and backing ratio",
    real: "Real on-chain custody and reads; the invariant is checked live.",
    simulated: "The collateral asset is a mock USDC on a testnet.",
  },
  {
    layer: "Mint, redeem, send and faucet",
    real: "Real state-changing transactions with real receipts.",
    simulated: "Amounts are demo units; 1 dUSD = 1 DEMO-USD.",
  },
  {
    layer: "Price feed",
    real: "FixedPriceSource is a real deployed contract seam.",
    simulated: "No consumer in v1; the peg is a fixed 1:1 demo constant.",
  },
  {
    layer: "Compliance policy",
    real: "Real on-chain allowlist, blocklist and jurisdiction gates.",
    simulated: "No KYC, names or documents; only booleans and a country code.",
  },
  {
    layer: "Fiat, bank, settlement",
    real: "Absent.",
    simulated: "Reserve backing is mock collateral, not fiat in a bank.",
  },
  {
    layer: "License, audit, insurance",
    real: "Absent.",
    simulated: "Not audited, not licensed, not deployed to mainnet.",
  },
];

const CONTRACTS = [
  { name: "MockUSDC", role: "6-decimal demo collateral" },
  { name: "CompliancePolicy", role: "Allowlist, blocklist, jurisdiction" },
  { name: "ReserveVault", role: "Collateral custody and ledger" },
  { name: "dUSD", role: "18-decimal stablecoin token" },
  { name: "MintRedeemController", role: "1:1 mint and redeem path" },
  { name: "TokenFaucet", role: "Demo mUSDC with cooldown and cap" },
  { name: "FixedPriceSource", role: "Price seam, no consumer in v1" },
] as const;

export default function TransparencyPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Transparency</h1>
        <p className="text-neutral-500">
          What is real and what is simulated in this case study.{" "}
          {safetyLabel(activeNetwork)} · {activeNetworkConfig.label} · No real
          money.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
        <table className="w-full text-left text-sm">
          <caption className="px-4 pt-4 text-left text-sm font-medium">
            Real vs simulated
          </caption>
          <thead className="border-b border-neutral-200 text-xs uppercase text-neutral-500 dark:border-neutral-800">
            <tr>
              <th className="px-4 py-2">Layer</th>
              <th className="px-4 py-2">What is real</th>
              <th className="px-4 py-2">What is simulated or absent</th>
            </tr>
          </thead>
          <tbody>
            {REAL_VS_SIMULATED.map((row) => (
              <tr
                key={row.layer}
                className="border-b border-neutral-100 last:border-0 dark:border-neutral-900"
              >
                <td className="px-4 py-3 font-medium">{row.layer}</td>
                <td className="px-4 py-3 text-neutral-600 dark:text-neutral-400">
                  {row.real}
                </td>
                <td className="px-4 py-3 text-neutral-600 dark:text-neutral-400">
                  {row.simulated}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Deployed contracts</h2>
        <p className="text-xs text-neutral-500">
          Addresses come from the {activeNetworkConfig.label} deployment
          manifest. Nothing in the app hard-codes them.
        </p>
        <div className="overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 text-xs uppercase text-neutral-500 dark:border-neutral-800">
              <tr>
                <th className="px-4 py-2">Contract</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Address</th>
              </tr>
            </thead>
            <tbody>
              {CONTRACTS.map(({ name, role }) => {
                const address =
                  deployment.contracts[
                    name as keyof typeof deployment.contracts
                  ];
                const href = explorerAddressUrl(activeNetwork, address);
                return (
                  <tr
                    key={name}
                    className="border-b border-neutral-100 last:border-0 dark:border-neutral-900"
                  >
                    <td className="px-4 py-3 font-medium">{name}</td>
                    <td className="px-4 py-3 text-neutral-600 dark:text-neutral-400">
                      {role}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="underline underline-offset-2"
                        >
                          {address} ↗
                        </a>
                      ) : (
                        address
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-md border border-neutral-200 p-4 text-xs text-neutral-600 dark:border-neutral-800">
        <p className="font-medium text-neutral-800 dark:text-neutral-200">
          Reproduce the deployment
        </p>
        <p className="mt-2">
          Manifest:{" "}
          <code className="font-mono">
            deployments/{activeNetwork}/deployment.json
          </code>
          , block {deployment.blockNumber}, deployer{" "}
          <span className="font-mono">{deployment.deployer}</span>.
        </p>
      </div>
    </section>
  );
}
