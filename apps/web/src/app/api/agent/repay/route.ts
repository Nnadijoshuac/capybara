import { dryRun, repayCalls, withdrawCalls, type Call } from "@capybara/core";
import { parseDollars, shares, ticker, spoken as usdc } from "@/lib/format";
import { account, BadRequest, client, handle, json, market, parseAddress } from "@/lib/server";

export const dynamic = "force-dynamic";

// Interest keeps accruing until the repayment lands; "all" asks for 0.03% spare, as /api/repay does.
const ALL_BUFFER_BPS = 3n;

// POST { wallet, dollars }   dollars: an amount such as "100", or "all"
//
// "all" clears the loan and hands every pledged share back to the wallet in the same run of
// transactions. A part payment leaves the shares locked. Same dry run as everything else.
export function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const user = parseAddress(body.wallet);
    const all = body.dollars === "all";
    const amount = all ? 0n : parseDollars(String(body.dollars ?? ""));
    if (!all && !amount) throw new BadRequest("dollars must be an amount such as \"100\", or \"all\"");

    const m = await market(2_000);
    const a = await account(user, true);
    if (a.debtUsdc === 0n) return json({ ok: false, reason: "nothing-owed", say: "There is no loan to pay back." }, 409);
    if (!all && amount! > a.debtUsdc) throw new BadRequest(`that is more than you owe (${usdc(a.debtUsdc)}); send "all" to clear the loan`);

    const needed = all ? a.debtUsdc + (a.debtUsdc * ALL_BUFFER_BPS) / 10_000n + 1n : amount!;
    if (a.usdcInWallet < needed) {
      return json({ ok: false, reason: "not-enough-usdc", say: `You need ${usdc(needed)} USDC in the wallet and have ${usdc(a.usdcInWallet)}.` }, 409);
    }

    const calls: Call[] = repayCalls(m, user, all ? "all" : amount!, needed);
    const steps = ["Let Aave take the USDC", all ? `Pay back the whole loan, about ${usdc(a.debtUsdc)}` : `Pay back ${usdc(amount!)}`];
    const unlocked: string[] = [];
    if (all) {
      for (const h of a.holdings.filter((h) => h.pledged > 0n)) {
        calls.push(...withdrawCalls(m, user, h.reserveId, "all"));
        steps.push(`Unlock ${shares(h.pledged, h.decimals)} ${ticker(h.symbol)} back to the wallet`);
        unlocked.push(`${shares(h.pledged, h.decimals)} ${ticker(h.symbol)}`);
      }
    }

    const sim = await dryRun(client, user, calls);
    if (!sim.ok) return json({ ok: false, reason: "would-revert", failedAt: sim.failedAt, say: sim.error }, 409);

    return json({
      ok: true,
      say: all
        ? `Pay back the whole loan, about ${usdc(a.debtUsdc)}${unlocked.length ? `, and get ${unlocked.join(" and ")} back` : ""}.`
        : `Pay back ${usdc(amount!)} of ${usdc(a.debtUsdc)}. The shares stay locked until the loan is cleared or you take some back.`,
      chainId: 8453,
      transactions: calls.map((c, i) => ({ to: c.to, data: c.data, value: "0", chainId: 8453, description: steps[i] ?? "" })),
      checkedAt: new Date(m.readAt * 1000).toISOString(),
    });
  });
}
