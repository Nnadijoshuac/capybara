import { describe, expect, it } from "vitest";
import { usd, type Position } from "./policy";
import { interest, quote, quoteAfterBorrow } from "./quote";

const RAY = 10n ** 27n;
const rate = (pct: number) => (BigInt(Math.round(pct * 100)) * RAY) / 10_000n;
const oneNvda: Position = {
  collateral: [{ symbol: "NVDAc", amount: 10n ** 8n, decimals: 8, price: usd(153.84), collateralFactorBps: 7000 }],
  debt: 0n,
};

describe("interest", () => {
  it("charges a week at 3.53% on $75.38 to about 5 cents, as the mainnet round trip did", () => {
    const week = interest(usd(75.38), rate(3.53), 7n * 24n * 3600n);
    expect(Number(week) / 1e8).toBeCloseTo(0.051, 3);
  });
  it("is zero with nothing owed", () => {
    expect(interest(0n, rate(24), 10n ** 9n)).toBe(0n);
  });
});

describe("quote", () => {
  it("offers 70% of Aave's limit on a weekday and has nothing at risk with no loan", () => {
    const q = quote(oneNvda, "open", rate(3.53));
    expect(q.collateralValue).toBe(usd(153.84));
    expect(q.aaveLimit).toBe(10_768_800_000n); // $107.688
    expect(q.available).toBe((10_768_800_000n * 7000n) / 10000n);
    expect(q.safeUnlessDropBps).toBeNull();
    expect(q.stocks[0]!.liquidationPrice).toBeNull();
    expect(q.rateBps).toBe(353);
  });

  it("offers less on a weekend", () => {
    expect(quote(oneNvda, "closed", rate(3.53)).available).toBeLessThan(quote(oneNvda, "open", rate(3.53)).available);
  });

  it("shows the price that would liquidate, and how far below today it is, once there is a loan", () => {
    const q = quoteAfterBorrow(oneNvda, usd(70), "open", rate(3.53));
    // liquidated when 0.70 x price = 70  ->  $100 ; that is 35% under $153.84
    expect(Number(q.stocks[0]!.liquidationPrice) / 1e8).toBeCloseTo(100, 4);
    expect(Number(q.stocks[0]!.dropToLiquidationBps)).toBe(3499); // 34.99%, rounded down
    expect(q.owed).toBe(usd(70));
    expect(q.weeklyCost).toBeGreaterThan(0n);
  });
});
