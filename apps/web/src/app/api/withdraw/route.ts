import { dryRun, marketSession, maxWithdraw, quote, withdrawCalls } from "@capybara/core";
import { account, BadRequest, client, handle, json, market, parseAddress, parseAmount, parseReserveId } from "@/lib/server";

export const dynamic = "force-dynamic";

// POST { user, reserveId, amount }   amount: raw stock units as a string, or "all"
// Taking stock back is only allowed down to what keeps the loan under the safe line.
export function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const user = parseAddress(body.user);
    const reserveId = parseReserveId(body.reserveId);
    const all = body.amount === "all";

    const m = await market(2_000);
    const stock = m.reserves.find((r) => r.reserveId === reserveId && !r.borrowable);
    if (!stock) throw new BadRequest("Capybara does not lend against that token");
    const a = await account(user, true);
    const held = a.holdings.find((h) => h.reserveId === reserveId);
    if (!held || held.pledged === 0n) throw new BadRequest(`no ${stock.symbol} is pledged`);

    const session = marketSession(m.readAt, a.oldestPriceUpdate);
    const allowed = held.isCollateral ? maxWithdraw(a.position, stock.symbol, session) : held.pledged;
    const amount = all ? held.pledged : parseAmount(body.amount, "amount");
    if (amount === 0n) throw new BadRequest("amount must be more than zero");
    if (amount > allowed) {
      return json({ ok: false, reason: "keeps-loan-safe", maxWithdraw: allowed, session }, 409);
    }

    const calls = withdrawCalls(m, user, reserveId, all ? "all" : amount);
    const sim = await dryRun(client, user, calls);
    if (!sim.ok) return json({ ok: false, reason: "would-revert", failedAt: sim.failedAt, message: sim.error }, 409);

    const after = {
      ...a.position,
      collateral: a.position.collateral
        .map((c) => (c.symbol === stock.symbol ? { ...c, amount: c.amount - amount } : c))
        .filter((c) => c.amount > 0n),
    };
    return json({ ok: true, chainId: 8453, calls, gasUsed: sim.gasUsed, quoteAfter: quote(after, session, m.usdcBorrowRateRay) });
  });
}
