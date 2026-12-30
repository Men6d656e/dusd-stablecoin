import { backingRatioBps, COLLATERAL_DECIMALS, DUSD_DECIMALS } from "./format";

const COLLATERAL_TO_DUSD =
  BigInt(10) ** BigInt(DUSD_DECIMALS - COLLATERAL_DECIMALS);

/** Basis points of backing: assets (6 dp) scaled to 18 dp over dUSD supply. */
export function coverageBps(assets: bigint, supply: bigint): bigint {
  return backingRatioBps(assets, supply);
}

/** 10000n → "100.00%". */
export function formatBps(bps: bigint): string {
  return `${(Number(bps) / 100).toFixed(2)}%`;
}

/**
 * The reserve invariant: every dUSD unit is backed by at least one unit of
 * collateral. With zero supply the vault is trivially backed.
 */
export function isFullyBacked(assets: bigint, supply: bigint): boolean {
  if (supply === BigInt(0)) return true;
  return assets * COLLATERAL_TO_DUSD >= supply;
}

/** Shortfall in 18-decimal dUSD units; zero when the vault is fully backed. */
export function shortfall(assets: bigint, supply: bigint): bigint {
  const backing = assets * COLLATERAL_TO_DUSD;
  return supply > backing ? supply - backing : BigInt(0);
}

export function reserveStatusLabel(assets: bigint, supply: bigint): string {
  if (supply === BigInt(0)) return "No supply yet";
  return isFullyBacked(assets, supply)
    ? "Fully backed"
    : "Under-collateralised";
}
