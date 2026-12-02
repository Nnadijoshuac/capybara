import {
  borrowCalls,
  checkBorrow,
  dryRun,
  marketSession,
  quote,
  usdcToUsd,
  type Position,
} from "@capybara/core";
import { account, BadRequest, client, handle, json, market, parseAddress, parseAmount, parseReserveId } from "@/lib/server";

export const dynamic = "force-dynamic";

// POST { user, reserveId, pledge, borrowUsdc }
//   pledge      raw stock units to add as collateral ("0" to borrow against what is already pledged)
//   borrowUsdc  USDC base units (6 decimals) to receive
//
// The browser only says what the user wants. Everything that decides whether it is allowed is
// re-read from Base here: balances, prices, the market session, and the batch itself is
// dry-run as the user's wallet before it is returned for signing.
export function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const user = parseAddress(body.user);
    const pledge = parseAmount(body.pledge, "pledge");
    const borrowUsdc = parseAmount(body.borrowUsdc, "borrowUsdc");
    const reserveId = parseReserveId(body.reserveId);

    const m = await market(2_000);
    const stock = m.reserves.find((r) => r.reserveId === reserveId && !r.borrowable);
    if (!stock) throw new BadRequest("Capybara does not lend against that token");
    if (stock.paused || stock.frozen) {
      return json({ ok: false, reason: "paused", message: `${stock.symbol} is paused on Aave right now, usually for a stock split or dividend. Try again later.` }, 409);
    }

    const a = await account(user, true);
    const held = a.holdings.find((h) => h.reserveId === reserveId);
    if (pledge > (held?.inWallet ?? 0n)) throw new BadRequest(`your wallet holds less ${stock.symbol} than that`);
    if (borrowUsdc > m.usdcLiquidity) {
      return json({ ok: false, reason: "pool-empty", message: "Aave's USDC pool does not have that much free right now." }, 409);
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
      return json({ ok: false, reason: decision.reason, maxBorrowUsd: decision.maxBorrow, session }, 409);
    }

    const calls = borrowCalls(m, user, reserveId, pledge, borrowUsdc);
    const sim = await dryRun(client, user, calls);
    if (!sim.ok) {
      return json({ ok: false, reason: "would-revert", failedAt: sim.failedAt, message: sim.error }, 409);
    }

    return json({
      ok: true,
      chainId: 8453,
      calls,
      gasUsed: sim.gasUsed,
      session,
      quoteAfter: quote({ ...after, debt: decision.newDebt }, session, m.usdcBorrowRateRay),
    });
  });
}
