import Link from "next/link";
import { AccountChip } from "@/components/AccountChip";
import { ChainGuard } from "@/components/ChainGuard";
import { ConnectButton } from "@/components/ConnectButton";
import { activeNetwork, activeNetworkConfig, tierLabel } from "@/lib/networks";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/faucet", label: "Faucet" },
  { href: "/mint", label: "Mint" },
  { href: "/redeem", label: "Redeem" },
  { href: "/send", label: "Send" },
  { href: "/reserves", label: "Reserves" },
  { href: "/compliance", label: "Compliance" },
  { href: "/transparency", label: "Transparency" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-neutral-200 dark:border-neutral-800">
      <ChainGuard />
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="font-semibold tracking-tight">
            dUSD
          </Link>
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
            >
              {link.label}
            </Link>
          ))}
          <span className="text-sm text-neutral-500">
            {activeNetworkConfig.label} · {tierLabel(activeNetwork)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ConnectButton />
          <AccountChip />
        </div>
      </nav>
    </header>
  );
}
