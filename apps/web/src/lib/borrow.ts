import "server-only";
import { borrowCalls, checkBorrow, dryRun, marketSession, quote, usdcToUsd, type Position } from "@capybara/core";
import type { Address } from "viem";
import { account, BadRequest, client, market } from "./server";

export type BorrowResult = { status: number; body: Record<string, unknown> };

/** Everything that decides whether a borrow is allowed, read fresh from Base: balances, prices,
 *  the market session, and a dry run of the batch as the user's wallet. The app's borrow route and
 *  the agent route both come through here, so there is one set of rules. */
export async function prepareBorrow(user: Address, reserveId: number, pledge: bigint, borrowUsdc: bigint): Promise<BorrowResult> {
  const m = await market(2_000);
  const stock = m.reserves.find((r) => r.reserveId === reserveId && !r.borrowable);
  if (!stock) throw new BadRequest("Capybara does not lend against that token");
  if (stock.paused || stock.frozen) {
    return { status: 409, body: { ok: false, reason: "paused", message: `${stock.symbol} is paused on Aave right now, usually for a stock split or dividend. Try again later.` } };
  }

  const a = await account(user, true);
  const held = a.holdings.find((h) => h.reserveId === reserveId);
  if (pledge > (held?.inWallet ?? 0n)) throw new BadRequest(`your wallet holds less ${stock.symbol} than that`);
  if (borrowUsdc > m.usdcLiquidity) {
    return { status: 409, body: { ok: false, reason: "pool-empty", message: "Aave's USDC pool does not have that much free right now." } };
  }

  // The position as it will be once the pledge lands.
  const existing = a.position.collateral.find((c) => c.symbol === stock.symbol);
  const after: Position = {
    debt: a.position.debt,
    collateral: existing
      ? a.position.collateral.map((c) => (c === existing ? { ...c, amount: c.amount + pledge } : c))
      : [
          ...a.position.collateral,
          { symbol: stock.symbol, amount: pledge, decimals: stock.decimals, price: stock.price, collateralFactorBps: stock.collateralFactorBps },
        ].filter((c) => c.amount > 0n),
  };
  const session = marketSession(m.readAt, Math.min(a.oldestPriceUpdate, stock.priceUpdatedAt));
  const decision = checkBorrow(after, usdcToUsd(borrowUsdc), session);
  if (!decision.ok) {
    return { status: 409, body: { ok: false, reason: decision.reason, maxBorrowUsd: decision.maxBorrow, session } };
  }

  const calls = borrowCalls(m, user, reserveId, pledge, borrowUsdc);
  const sim = await dryRun(client, user, calls);
  if (!sim.ok) {
    return { status: 409, body: { ok: false, reason: "would-revert", failedAt: sim.failedAt, message: sim.error } };
  }

  return {
    status: 200,
    body: {
      ok: true,
      chainId: 8453,
      calls,
      gasUsed: sim.gasUsed,
      session,
      quoteAfter: quote({ ...after, debt: decision.newDebt }, session, m.usdcBorrowRateRay),
    },
  };
}
