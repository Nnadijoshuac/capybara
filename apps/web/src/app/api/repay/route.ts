import { dryRun, marketSession, quote, repayCalls, usdcToUsd } from "@capybara/core";
import { account, BadRequest, client, handle, json, market, parseAddress, parseAmount } from "@/lib/server";

export const dynamic = "force-dynamic";

// Interest keeps accruing between this response and the block the repayment lands in, so
// "pay back everything" needs a little USDC above today's figure. An hour at the 24% ceiling
// rate is under 0.003% of the debt; we ask for that much spare.
const ALL_BUFFER_BPS = 3n; // 0.03%

// POST { user, amount }   amount: USDC base units as a string, or "all"
export function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const user = parseAddress(body.user);
    const all = body.amount === "all";
    const amount = all ? 0n : parseAmount(body.amount, "amount");

    const m = await market(2_000);
    const a = await account(user, true);
    if (a.debtUsdc === 0n) return json({ ok: false, reason: "nothing-owed", message: "There is no loan to pay back." }, 409);

    const needed = all ? a.debtUsdc + (a.debtUsdc * ALL_BUFFER_BPS) / 10_000n + 1n : amount;
    if (!all && amount === 0n) throw new BadRequest("amount must be more than zero");
    if (!all && amount > a.debtUsdc) throw new BadRequest("that is more than you owe; send \"all\" to clear the loan");
    if (a.usdcInWallet < needed) {
      return json({ ok: false, reason: "not-enough-usdc", neededUsdc: needed, inWalletUsdc: a.usdcInWallet }, 409);
    }

    const calls = repayCalls(m, user, all ? "all" : amount, all ? needed : amount);
    const sim = await dryRun(client, user, calls);
    if (!sim.ok) return json({ ok: false, reason: "would-revert", failedAt: sim.failedAt, message: sim.error }, 409);

    const session = marketSession(m.readAt, a.oldestPriceUpdate);
    const remaining = all ? 0n : a.position.debt - usdcToUsd(amount);
    return json({
      ok: true,
      chainId: 8453,
      calls,
      gasUsed: sim.gasUsed,
      quoteAfter: quote({ ...a.position, debt: remaining > 0n ? remaining : 0n }, session, m.usdcBorrowRateRay),
    });
  });
}
