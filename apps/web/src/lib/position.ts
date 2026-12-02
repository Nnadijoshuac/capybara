// The user's position rebuilt in the browser from the API's account and market, so the borrow form
// can show live numbers while someone types. The server re-checks everything before signing.
import { availableToBorrow, OFFER_FRACTION_BPS, usdcToUsd, type Collateral, type MarketSession, type Position } from "@capybara/core";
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

/** The fewest shares of one stock to lock so that `wantUsd` (8 decimals) fits under the offer,
 *  rounded up to a hundredth of a share and capped at what the wallet holds. Locking only what the
 *  loan needs keeps the rest of the portfolio free and makes the safe line mean something. */
export function sharesToLock(
  base: Position,
  stock: { decimals: number; price: bigint; limitBps: number },
  inWallet: bigint,
  wantUsd: bigint,
  session: MarketSession,
): bigint {
  const short = wantUsd - availableToBorrow(base, session);
  if (short <= 0n) return 0n;
  // each share adds price * limit * offer fraction of room
  const perShare = (stock.price * BigInt(stock.limitBps) * OFFER_FRACTION_BPS[session]) / 10_000n / 10_000n;
  if (perShare === 0n) return inWallet;
  const unit = 10n ** BigInt(stock.decimals);
  const step = unit / 100n > 0n ? unit / 100n : 1n;
  let amount = (short * unit + perShare - 1n) / perShare;
  amount = ((amount + step - 1n) / step) * step;
  return amount < inWallet ? amount : inWallet;
}
