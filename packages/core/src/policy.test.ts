import { describe, expect, it } from "vitest";
import {
  aaveLimit,
  availableToBorrow,
  checkBorrow,
  dropToLiquidationBps,
  healthFactorBps,
  liquidationPrice,
  maxWithdraw,
  offerCeiling,
  repayToBeSafe,
  sharesToLock,
  totalValue,
  usd,
  usdcToUsd,
  usdToUsdc,
  type Collateral,
  type Position,
} from "./policy";

// Collateral factors are the live values on the MAG7 spoke on Base. Prices are rounded.
const nvda = (shares: number, price = 153.84): Collateral => ({
  symbol: "NVDAc",
  amount: BigInt(Math.round(shares * 1e8)),
  decimals: 8,
  price: usd(price),
  collateralFactorBps: 7000,
});
const aapl = (shares: number, price = 354.5): Collateral => ({
  symbol: "AAPLc",
  amount: BigInt(Math.round(shares * 1e8)),
  decimals: 8,
  price: usd(price),
  collateralFactorBps: 7800,
});
const pos = (collateral: Collateral[], debtDollars = 0): Position => ({ collateral, debt: usd(debtDollars) });

describe("value and limits", () => {
  it("values a holding at amount x price", () => {
    expect(totalValue(pos([nvda(2)]))).toBe(usd(307.68));
  });

  it("sums value x collateral factor across stocks for Aave's limit", () => {
    // 2 NVDA = $307.68 x 70% = $215.376 ; 1 AAPL = $354.50 x 78% = $276.51
    expect(aaveLimit(pos([nvda(2), aapl(1)]))).toBe(21_537_600_000n + 27_651_000_000n);
  });

  it("offers 70% of Aave's limit while the market is open and 55% while it is closed", () => {
    const p = pos([aapl(1)]);
    expect(offerCeiling(p, "open")).toBe((usd(276.51) * 7000n) / 10000n);
    expect(offerCeiling(p, "closed")).toBe((usd(276.51) * 5500n) / 10000n);
  });

  it("never offers less than zero, even past the ceiling", () => {
    expect(availableToBorrow(pos([aapl(1)], 260), "open")).toBe(0n);
  });
});

describe("checkBorrow", () => {
  it("refuses to lend with no collateral", () => {
    expect(checkBorrow(pos([]), usd(10), "open")).toEqual({ ok: false, reason: "no-collateral", maxBorrow: 0n });
  });

  it("refuses zero and negative amounts", () => {
    expect(checkBorrow(pos([aapl(1)]), 0n, "open").ok).toBe(false);
    expect(checkBorrow(pos([aapl(1)]), -1n, "open").ok).toBe(false);
  });

  it("refuses more than the offer and says what the maximum is", () => {
    const p = pos([aapl(1)]);
    expect(checkBorrow(p, usd(250), "open")).toEqual({
      ok: false,
      reason: "over-offer",
      maxBorrow: availableToBorrow(p, "open"),
    });
  });

  it("allows a borrow inside the offer and reports the new health and the room to fall", () => {
    const r = checkBorrow(pos([aapl(1)]), usd(100), "open");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.newDebt).toBe(usd(100));
      expect(r.healthFactorBps).toBe((usd(276.51) * 10000n) / usd(100)); // 2.7651
      expect(r.safeUnlessDropBps).toBe(((usd(276.51) - usd(100)) * 10000n) / usd(276.51)); // about 63.8%
    }
  });

  it("is stricter while the market is closed: an amount fine on Friday is refused on Saturday", () => {
    const p = pos([aapl(1)]);
    const amount = usd(180); // under 70% of $276.51 ($193.56), over 55% ($152.08)
    expect(checkBorrow(p, amount, "open").ok).toBe(true);
    expect(checkBorrow(p, amount, "closed").ok).toBe(false);
  });

  it("counts existing debt against the offer", () => {
    const p = pos([aapl(1)], 150);
    expect(availableToBorrow(p, "open")).toBe(offerCeiling(p, "open") - usd(150));
  });
});

describe("risk in plain numbers", () => {
  it("has no health factor and nothing to liquidate without debt", () => {
    expect(healthFactorBps(pos([aapl(1)]))).toBeNull();
    expect(dropToLiquidationBps(pos([aapl(1)]))).toBeNull();
    expect(liquidationPrice(pos([aapl(1)]), "AAPLc")).toBeNull();
  });

  it("finds the price at which a single-stock position is liquidated", () => {
    // $100 owed against 1 AAPL at 78%: liquidated when price x 0.78 = 100, so $128.2051
    const lp = liquidationPrice(pos([aapl(1)], 100), "AAPLc")!;
    expect(Number(lp) / 1e8).toBeCloseTo(128.2051, 3);
  });

  it("puts the health factor at exactly 1 at the liquidation price", () => {
    const p = pos([nvda(3)], 200);
    const lp = liquidationPrice(p, "NVDAc")!;
    const hf = healthFactorBps(pos([nvda(3, Number(lp) / 1e8)], 200))!;
    expect(Number(hf)).toBeGreaterThanOrEqual(9999);
    expect(Number(hf)).toBeLessThanOrEqual(10001);
  });

  it("says one stock alone cannot liquidate you when the others cover the debt", () => {
    // AAPL alone supports $276 of debt; owing $100, NVDA could go to zero without liquidation.
    expect(liquidationPrice(pos([aapl(1), nvda(1)], 100), "NVDAc")).toBeNull();
  });

  it("reports no room to fall when already at or past the line", () => {
    expect(dropToLiquidationBps(pos([aapl(1)], 400))).toBe(0n);
  });
});

describe("repaying", () => {
  it("needs nothing back while under the ceiling", () => {
    expect(repayToBeSafe(pos([aapl(1)], 100), "open")).toBe(0n);
  });

  it("asks for exactly the amount over the ceiling", () => {
    const p = pos([aapl(1)], 180);
    expect(repayToBeSafe(p, "closed")).toBe(usd(180) - offerCeiling(p, "closed"));
  });
});

describe("taking stock back", () => {
  it("returns everything when nothing is owed", () => {
    expect(maxWithdraw(pos([aapl(2)]), "AAPLc", "open")).toBe(2n * 10n ** 8n);
  });

  it("returns nothing of a stock that is not pledged", () => {
    expect(maxWithdraw(pos([aapl(1)]), "NVDAc", "open")).toBe(0n);
  });

  it("keeps enough pledged that the loan stays under the offer ceiling", () => {
    const p = pos([aapl(2)], 100);
    const max = maxWithdraw(p, "AAPLc", "open");
    expect(max).toBeGreaterThan(0n);
    expect(max).toBeLessThan(2n * 10n ** 8n);
    const after = { ...p, collateral: [{ ...p.collateral[0]!, amount: p.collateral[0]!.amount - max }] };
    expect(offerCeiling(after, "open")).toBeGreaterThanOrEqual(p.debt);
    // one more satoshi-of-a-share would break the ceiling
    const tooMuch = { ...p, collateral: [{ ...p.collateral[0]!, amount: p.collateral[0]!.amount - max - 1000n }] };
    expect(offerCeiling(tooMuch, "open")).toBeLessThan(p.debt);
  });

  it("returns nothing when the loan is already over the ceiling", () => {
    expect(maxWithdraw(pos([aapl(1)], 200), "AAPLc", "open")).toBe(0n);
  });
});

describe("units", () => {
  it("converts USDC base units to 8-decimal USD and back", () => {
    expect(usdcToUsd(1_500_000n)).toBe(usd(1.5));
    expect(usdToUsdc(usd(1.5))).toBe(1_500_000n);
  });
});

describe("sharesToLock", () => {
  const stock = { decimals: 8, price: usd(153.84), limitBps: 7000 };

  it("locks the fewest hundredths of a share that cover the loan", () => {
    // each NVDA share adds 153.84 x 70% x 70% = $75.38 of room while the market is open
    const lock = sharesToLock(pos([]), stock, 10n * 10n ** 8n, usd(250), "open");
    expect(lock).toBe(332_000_000n);
    const after = pos([{ ...nvda(3.32) }]);
    expect(availableToBorrow(after, "open") >= usd(250)).toBe(true);
    expect(availableToBorrow(pos([nvda(3.31)]), "open") < usd(250)).toBe(true);
  });

  it("locks nothing new when the shares already pledged cover it", () => {
    expect(sharesToLock(pos([nvda(10)]), stock, 5n * 10n ** 8n, usd(100), "open")).toBe(0n);
  });

  it("never locks more than the wallet holds", () => {
    expect(sharesToLock(pos([]), stock, 2n * 10n ** 8n, usd(10_000), "open")).toBe(2n * 10n ** 8n);
  });

  it("needs more shares while the market is closed", () => {
    const open = sharesToLock(pos([]), stock, 100n * 10n ** 8n, usd(250), "open");
    const closed = sharesToLock(pos([]), stock, 100n * 10n ** 8n, usd(250), "closed");
    expect(closed > open).toBe(true);
  });
});
