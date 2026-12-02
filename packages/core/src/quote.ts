// Turns a position into the numbers a person needs to decide, and nothing else.
//
// No health factors, no LTV, no collateral factors. Four answers:
//   How much can I get?         offer
//   What does it cost?          rate, and cost per week for the amount
//   When would I lose my stock? the price each stock would have to fall to, and the % fall
//   Is anything unusual today?  weekend / paused prices
import {
  aaveLimit,
  availableToBorrow,
  dropToLiquidationBps,
  liquidationPrice,
  offerCeiling,
  totalValue,
  valueOf,
  type MarketSession,
  type Position,
} from "./policy";

const RAY = 10n ** 27n;
const YEAR_S = 365n * 24n * 3600n;

export type StockLine = {
  symbol: string;
  value: bigint;
  price: bigint;
  /** The price at which this stock alone would push the position into liquidation. */
  liquidationPrice: bigint | null;
  /** How far that is below today's price, in bps. */
  dropToLiquidationBps: bigint | null;
};

export type Quote = {
  session: MarketSession;
  /** Everything pledged, in USD (8 decimals). */
  collateralValue: bigint;
  /** What we will let the position owe in total right now. */
  ceiling: bigint;
  /** What Aave itself would allow before liquidating. Shown only as the edge, never offered. */
  aaveLimit: bigint;
  owed: bigint;
  /** More cash available now. */
  available: bigint;
  /** Yearly borrow rate in bps, rounded. Variable. */
  rateBps: number;
  /** Interest a week on what is owed, USD 8 decimals. */
  weeklyCost: bigint;
  /** How far the whole basket can fall together before liquidation. null with no loan. */
  safeUnlessDropBps: bigint | null;
  stocks: StockLine[];
};

/** Interest over `seconds` on `amount`, simple, at a RAY yearly rate. Good to a cent over weeks. */
export function interest(amount: bigint, rateRay: bigint, seconds: bigint): bigint {
  return (amount * rateRay * seconds) / (RAY * YEAR_S);
}

export function quote(p: Position, session: MarketSession, rateRay: bigint): Quote {
  return {
    session,
    collateralValue: totalValue(p),
    ceiling: offerCeiling(p, session),
    aaveLimit: aaveLimit(p),
    owed: p.debt,
    available: availableToBorrow(p, session),
    rateBps: Number((rateRay * 10_000n) / RAY),
    weeklyCost: interest(p.debt, rateRay, 7n * 24n * 3600n),
    safeUnlessDropBps: dropToLiquidationBps(p),
    stocks: p.collateral.map((c) => {
      const lp = liquidationPrice(p, c.symbol);
      return {
        symbol: c.symbol,
        value: valueOf(c),
        price: c.price,
        liquidationPrice: lp,
        dropToLiquidationBps: lp === null ? null : ((c.price - lp) * 10_000n) / c.price,
      };
    }),
  };
}

/** The same quote as if `extra` more were borrowed: what the screen shows while a user drags. */
export function quoteAfterBorrow(p: Position, extra: bigint, session: MarketSession, rateRay: bigint): Quote {
  return quote({ ...p, debt: p.debt + extra }, session, rateRay);
}
