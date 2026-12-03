// Every borrowing decision Capybara makes lives in this file, and nowhere else.
//
// Aave V4 already decides what is *allowed*: a position is liquidated the moment its debt reaches
// the sum of (collateral value x collateral factor). Capybara decides what is *sensible to offer*.
// Our users are not risk desks, so we never offer the full Aave limit. We offer an amount that
// leaves room for an ordinary bad week, and less again when the stock market is closed, because
// the price feeds hold Friday's close all weekend and then move in one step on Monday.
//
// Money is bigint throughout. USD values carry USD_DECIMALS (8, the oracle's precision).

export const USD_DECIMALS = 8;
const USD = 10n ** BigInt(USD_DECIMALS);
const BPS = 10_000n;

export type Collateral = {
  symbol: string;
  /** Raw token amount, in the token's own decimals. */
  amount: bigint;
  decimals: number;
  /** Oracle price in USD, USD_DECIMALS. Already includes the token's share multiplier. */
  price: bigint;
  /** Aave collateral factor in basis points. Also the liquidation point. */
  collateralFactorBps: number;
};

export type Position = {
  collateral: Collateral[];
  /** Outstanding USDC debt in USD, USD_DECIMALS. */
  debt: bigint;
};

export type MarketSession = "open" | "closed";

/** How much of Aave's limit we are willing to use. Below 1 so a normal drop never liquidates. */
export const OFFER_FRACTION_BPS: Record<MarketSession, bigint> = {
  // Open: the basket can fall about 30% before the position is at Aave's line.
  open: 7_000n,
  // Closed: the Monday reopen can gap in one step. Leave room for a bigger move.
  closed: 5_500n,
};

export function valueOf(c: Collateral): bigint {
  return (c.amount * c.price) / 10n ** BigInt(c.decimals);
}

export function totalValue(p: Position): bigint {
  return p.collateral.reduce((s, c) => s + valueOf(c), 0n);
}

/** Aave's hard limit: owing this much means liquidation. */
export function aaveLimit(p: Position): bigint {
  return p.collateral.reduce((s, c) => s + (valueOf(c) * BigInt(c.collateralFactorBps)) / BPS, 0n);
}

/** Health factor scaled by 1e4 (10_000 = 1.00). null when there is no debt. */
export function healthFactorBps(p: Position): bigint | null {
  if (p.debt === 0n) return null;
  return (aaveLimit(p) * BPS) / p.debt;
}

/** The most Capybara will let this position owe in total, for the current market session. */
export function offerCeiling(p: Position, session: MarketSession): bigint {
  return (aaveLimit(p) * OFFER_FRACTION_BPS[session]) / BPS;
}

/** How much more USDC we will offer right now. Never negative. */
export function availableToBorrow(p: Position, session: MarketSession): bigint {
  const room = offerCeiling(p, session) - p.debt;
  return room > 0n ? room : 0n;
}

export type BorrowCheck =
  | { ok: true; newDebt: bigint; healthFactorBps: bigint; safeUnlessDropBps: bigint }
  | { ok: false; reason: "zero" | "over-offer" | "no-collateral"; maxBorrow: bigint };

/** Decide whether a borrow of `amount` (USD, USD_DECIMALS) should go ahead. */
export function checkBorrow(p: Position, amount: bigint, session: MarketSession): BorrowCheck {
  if (aaveLimit(p) === 0n) return { ok: false, reason: "no-collateral", maxBorrow: 0n };
  const max = availableToBorrow(p, session);
  if (amount <= 0n) return { ok: false, reason: "zero", maxBorrow: max };
  if (amount > max) return { ok: false, reason: "over-offer", maxBorrow: max };
  const next = { ...p, debt: p.debt + amount };
  return {
    ok: true,
    newDebt: next.debt,
    healthFactorBps: healthFactorBps(next)!,
    safeUnlessDropBps: dropToLiquidationBps(next)!,
  };
}

/** How far every stock in the basket can fall together, in bps, before Aave liquidates.
 *  null when there is no debt. 0 when the position is already at or past the line. */
export function dropToLiquidationBps(p: Position): bigint | null {
  if (p.debt === 0n) return null;
  const limit = aaveLimit(p);
  if (limit <= p.debt) return 0n;
  return ((limit - p.debt) * BPS) / limit;
}

/** The price one stock would have to fall to, all others unchanged, for the position to be
 *  liquidated. null if there is no debt, or if that stock alone cannot cause it. */
export function liquidationPrice(p: Position, symbol: string): bigint | null {
  if (p.debt === 0n) return null;
  const c = p.collateral.find((x) => x.symbol === symbol);
  if (!c || c.amount === 0n) return null;
  const others = aaveLimit({ ...p, collateral: p.collateral.filter((x) => x !== c) });
  const needed = p.debt - others; // what this stock's weighted value must still cover
  if (needed <= 0n) return null;
  // needed = amount * price / 10^dec * cf / BPS   =>   price = needed * BPS * 10^dec / (amount * cf)
  return (needed * BPS * 10n ** BigInt(c.decimals)) / (c.amount * BigInt(c.collateralFactorBps));
}

/** USDC to repay to bring the position back under the offer ceiling for this session. */
export function repayToBeSafe(p: Position, session: MarketSession): bigint {
  const over = p.debt - offerCeiling(p, session);
  return over > 0n ? over : 0n;
}

/** The most of one pledged stock that can come back to the wallet while staying under the offer
 *  ceiling. With no debt that is everything. Raw token units. */
export function maxWithdraw(p: Position, symbol: string, session: MarketSession): bigint {
  const c = p.collateral.find((x) => x.symbol === symbol);
  if (!c) return 0n;
  if (p.debt === 0n) return c.amount;
  // ceiling(after) = (limit - removedValue * cf) * offer >= debt
  // => removedValue <= (limit - debt / offer) / cf
  const offer = OFFER_FRACTION_BPS[session];
  const limitNeeded = (p.debt * BPS + offer - 1n) / offer; // round up: never let the user over-withdraw
  const spare = aaveLimit(p) - limitNeeded;
  if (spare <= 0n) return 0n;
  const removableValue = (spare * BPS) / BigInt(c.collateralFactorBps);
  const removable = (removableValue * 10n ** BigInt(c.decimals)) / c.price;
  return removable < c.amount ? removable : c.amount;
}

/** The fewest shares of one stock to lock so that `wantUsd` fits under the offer, rounded up to a
 *  hundredth of a share and capped at what the wallet holds. Locking only what the loan needs keeps
 *  the rest of the portfolio free and makes the safe line mean something. `limitBps` is the
 *  stock's collateral factor on Aave. */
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
  const perShare = (stock.price * BigInt(stock.limitBps) * OFFER_FRACTION_BPS[session]) / BPS / BPS;
  if (perShare === 0n) return inWallet;
  const unit = 10n ** BigInt(stock.decimals);
  const step = unit / 100n > 0n ? unit / 100n : 1n;
  let amount = (short * unit + perShare - 1n) / perShare;
  amount = ((amount + step - 1n) / step) * step;
  return amount < inWallet ? amount : inWallet;
}

/** USDC base units (6 decimals) to USD_DECIMALS and back. USDC is counted at $1, as Aave does. */
export const usdcToUsd = (usdc: bigint) => usdc * 100n;
export const usdToUsdc = (usdValue: bigint) => usdValue / 100n;
/** Dollars as a number to USD_DECIMALS. Only for tests and display defaults, never for user input. */
export const usd = (dollars: number) => BigInt(Math.round(dollars * 100)) * (USD / 100n);
