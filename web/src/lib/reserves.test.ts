import { describe, expect, it } from "vitest";
import {
  coverageBps,
  formatBps,
  isFullyBacked,
  reserveStatusLabel,
  shortfall,
} from "./reserves";

const ONE_DUSD = BigInt("1000000000000000000");
const ONE_MUSDC = BigInt(1_000_000);

describe("reserve helpers", () => {
  it("reports 100% when assets match supply at the 1e12 scale", () => {
    const assets = BigInt(100) * ONE_MUSDC;
    const supply = BigInt(100) * ONE_DUSD;
    expect(coverageBps(assets, supply)).toBe(BigInt(10_000));
    expect(formatBps(coverageBps(assets, supply))).toBe("100.00%");
    expect(isFullyBacked(assets, supply)).toBe(true);
    expect(shortfall(assets, supply)).toBe(BigInt(0));
    expect(reserveStatusLabel(assets, supply)).toBe("Fully backed");
  });

  it("handles surplus collateral without changing the status", () => {
    const assets = BigInt(150) * ONE_MUSDC;
    const supply = BigInt(100) * ONE_DUSD;
    expect(isFullyBacked(assets, supply)).toBe(true);
    expect(coverageBps(assets, supply)).toBe(BigInt(15_000));
    expect(formatBps(coverageBps(assets, supply))).toBe("150.00%");
    expect(shortfall(assets, supply)).toBe(BigInt(0));
  });

  it("reports a shortfall when supply exceeds the backing", () => {
    const assets = BigInt(90) * ONE_MUSDC;
    const supply = BigInt(100) * ONE_DUSD;
    expect(isFullyBacked(assets, supply)).toBe(false);
    expect(shortfall(assets, supply)).toBe(BigInt(10) * ONE_DUSD);
    expect(reserveStatusLabel(assets, supply)).toBe("Under-collateralised");
  });

  it("treats zero supply as trivially backed with a clear label", () => {
    expect(isFullyBacked(BigInt(0), BigInt(0))).toBe(true);
    expect(coverageBps(BigInt(0), BigInt(0))).toBe(BigInt(0));
    expect(formatBps(BigInt(0))).toBe("0.00%");
    expect(reserveStatusLabel(BigInt(0), BigInt(0))).toBe("No supply yet");
  });
});
