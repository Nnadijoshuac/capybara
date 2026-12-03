// The user's position rebuilt in the browser from the API's account and market, so the borrow form
// can show live numbers while someone types. The server re-checks everything before signing.
import { usdcToUsd, type Collateral, type Position } from "@capybara/core";
import type { Account, Market } from "./client";

export function positionOf(a: Account, m: Market, pledgeExtra?: { reserveId: number; amount: bigint }): Position {
  const collateral: Collateral[] = [];
  for (const h of a.holdings) {
    const stock = m.stocks.find((s) => s.reserveId === h.reserveId);
    if (!stock) continue;
    const pledged = h.isCollateral ? h.pledged : 0n;
    const extra = pledgeExtra?.reserveId === h.reserveId ? pledgeExtra.amount : 0n;
    const amount = pledged + extra;
    if (amount > 0n) collateral.push({ symbol: h.symbol, amount, decimals: h.decimals, price: stock.price, collateralFactorBps: stock.limitBps });
  }
  return { collateral, debt: usdcToUsd(a.debtUsdc) };
}

export { sharesToLock } from "@capybara/core";
