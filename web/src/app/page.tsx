"use client";

import {
  ArrowDownToLine,
  ArrowRight,
  Coins,
  Droplets,
  Eye,
  FileText,
  Send,
  ShieldCheck,
} from "lucide-react";
import { motion, useInView, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";

const SECTIONS = [
  { id: "00", label: "Hero" },
  { id: "01", label: "What it is" },
  { id: "02", label: "How it works" },
  { id: "03", label: "Proof of reserves" },
  { id: "04", label: "Compliance" },
  { id: "05", label: "Try it" },
];

function Reveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export default function LandingPage() {
  const { scrollYProgress } = useScroll();
  const progress = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <div className="relative">
      {/* scroll progress rail (desktop right) */}
      <div className="pointer-events-none fixed right-6 top-1/2 z-40 hidden -translate-y-1/2 lg:block">
        <div className="flex flex-col items-center gap-2">
          {SECTIONS.map((s) => (
            <span
              key={s.id}
              className="font-mono text-[10px] tracking-widest text-muted-foreground"
            >
              {s.id}
            </span>
          ))}
        </div>
        <motion.div
          className="mt-2 h-24 w-px origin-top bg-primary"
          style={{ scaleY: progress }}
        />
      </div>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Secure · 1:1 reserved · testnet
            </p>
            <h1 className="mt-4 text-6xl font-semibold tracking-tight lg:text-7xl">
              dUSD
            </h1>
            <p className="mt-4 text-xl text-muted-foreground">
              A fiat-backed stablecoin case study. 1 dUSD = 1 mUSDC in an
              on-chain vault.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/dashboard#get-started">
                  <ArrowRight className="size-4" /> Start demo
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/dashboard">Open dashboard</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Testnet only · no real money
            </p>
          </Reveal>

          <Reveal className="flex justify-center">
            <div className="relative h-64 w-64 rounded-2xl border border-border bg-card/60 backdrop-blur">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <Coins className="size-10 text-primary" />
                  <span className="font-mono text-xs">Reserve Core</span>
                  <span className="font-mono text-[10px]">
                    dUSD disc · mUSDC block · 1:1 link
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 01 What it is */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            01 / What it is
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            A calm, verifiable stablecoin
          </h2>
        </Reveal>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <Reveal>
            <div className="rounded-xl border border-border bg-card p-6">
              <ShieldCheck className="size-6 text-primary" />
              <h3 className="mt-3 font-semibold">1:1 backing</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Every dUSD is backed by mUSDC held in the vault. The invariant
                totalSupply ≤ vault.totalAssets is checked on-chain.
              </p>
            </div>
          </Reveal>
          <Reveal>
            <div className="rounded-xl border border-border bg-card p-6">
              <FileText className="size-6 text-primary" />
              <h3 className="mt-3 font-semibold">7 contracts · 149 tests</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Foundry contracts on Base Sepolia, verified and reproducible.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 02 How it works */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            02 / How it works
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            Faucet → Mint → Send → Redeem
          </h2>
        </Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Droplets, title: "Faucet", text: "Claim free test mUSDC." },
            {
              icon: Coins,
              title: "Mint",
              text: "Deposit mUSDC, mint dUSD 1:1.",
            },
            {
              icon: Send,
              title: "Send",
              text: "Transfer dUSD to another address.",
            },
            {
              icon: ArrowDownToLine,
              title: "Redeem",
              text: "Burn dUSD, release mUSDC 1:1.",
            },
          ].map((step, i) => (
            <Reveal key={step.title}>
              <div className="rounded-xl border border-border bg-card p-6">
                <step.icon className="size-6 text-primary" />
                <h3 className="mt-3 font-semibold">
                  {i + 1}. {step.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {step.text}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 03 Proof of reserves */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            03 / Proof of reserves
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            totalSupply ≤ vault.totalAssets
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            The dashboard reads both values from the chain every block and shows
            the backing ratio. Values are real on-chain reads.
          </p>
        </Reveal>
      </section>

      {/* 04 Compliance */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            04 / Compliance &amp; transparency
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            Policy rules and real vs simulated
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Allowlist, blocklist, and jurisdiction gates are enforced on-chain.
            See the transparency page for what is real and what is simulated.
          </p>
          <div className="mt-6 flex gap-3">
            <Button asChild variant="outline">
              <Link href="/transparency">Transparency</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/compliance">Compliance</Link>
            </Button>
          </div>
        </Reveal>
      </section>

      {/* 05 Final CTA */}
      <section className="mx-auto max-w-6xl px-6 py-20 text-center">
        <Reveal>
          <h2 className="text-4xl font-semibold tracking-tight">
            Ready to try?
          </h2>
          <p className="mt-3 text-muted-foreground">
            Testnet only · no real money
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/dashboard#get-started">Start demo</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/dashboard">Open dashboard</Link>
            </Button>
          </div>
        </Reveal>
      </section>

      <SiteFooter />
    </div>
  );
}
