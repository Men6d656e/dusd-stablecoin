"use client";

import {
  ArrowDownToLine,
  Coins,
  Droplets,
  Eye,
  FileText,
  LayoutDashboard,
  Send,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { AccountChip } from "@/components/AccountChip";
import { ConnectButton } from "@/components/ConnectButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { activeNetwork, activeNetworkConfig } from "@/lib/networks";

const MONEY_LINKS = [
  { href: "/faucet", label: "Faucet", icon: Droplets },
  { href: "/mint", label: "Mint", icon: Coins },
  { href: "/redeem", label: "Redeem", icon: ArrowDownToLine },
  { href: "/send", label: "Send", icon: Send },
];

const TRUST_LINKS = [
  { href: "/reserves", label: "Reserves", icon: ShieldCheck },
  { href: "/compliance", label: "Compliance", icon: FileText },
  { href: "/transparency", label: "Transparency", icon: Eye },
];

function pageTitle(pathname: string) {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname.startsWith("/faucet")) return "Faucet";
  if (pathname.startsWith("/mint")) return "Mint";
  if (pathname.startsWith("/redeem")) return "Redeem";
  if (pathname.startsWith("/send")) return "Send";
  if (pathname.startsWith("/reserves")) return "Reserves";
  if (pathname.startsWith("/compliance")) return "Compliance";
  if (pathname.startsWith("/transparency")) return "Transparency";
  return "dUSD";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  const title = useMemo(() => pageTitle(pathname), [pathname]);

  if (isLanding) {
    return (
      <div className="min-h-screen">
        <header className="border-b border-border">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link
              href="/"
              className="flex items-center gap-2 font-semibold tracking-tight"
            >
              <span className="text-primary">◆</span> dUSD
              <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                Testnet
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main>{children}</main>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="px-4 py-3">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="text-primary">◆</span> dUSD
          </Link>
          <p className="text-xs text-muted-foreground">
            {activeNetworkConfig.label} · testnet
          </p>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Overview</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === "/dashboard"}
                  >
                    <Link href="/dashboard">
                      <LayoutDashboard />
                      <span>Dashboard</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Money</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {MONEY_LINKS.map((link) => (
                  <SidebarMenuItem key={link.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname.startsWith(link.href)}
                    >
                      <Link href={link.href}>
                        <link.icon />
                        <span>{link.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Trust</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {TRUST_LINKS.map((link) => (
                  <SidebarMenuItem key={link.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname.startsWith(link.href)}
                    >
                      <Link href={link.href}>
                        <link.icon />
                        <span>{link.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="gap-2 px-4 py-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-primary" />
            {activeNetworkConfig.label}
          </div>
          <ThemeToggle />
          <p>web v1.0.0 · Testnet only · No real money</p>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b border-border px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-4" />
          <div className="flex flex-1 items-center justify-between gap-2">
            <div>
              <h1 className="text-sm font-semibold">{title}</h1>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-muted-foreground sm:inline">
                {activeNetwork}
              </span>
              <ConnectButton />
              <AccountChip />
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
