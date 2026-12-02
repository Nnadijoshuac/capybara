import { marketSession, maxWithdraw, quote } from "@capybara/core";
import { account, handle, json, market, parseAddress } from "@/lib/server";

export const dynamic = "force-dynamic";

// Everything one wallet has, owes and can get right now, in the shape the screen needs.
export function GET(_: Request, ctx: { params: Promise<{ address: string }> }) {
  return handle(async () => {
    const user = parseAddress((await ctx.params).address);
    const [m, a] = await Promise.all([market(), account(user)]);
    const session = marketSession(m.readAt, a.oldestPriceUpdate);
    return json({
      user,
      session,
      debtUsdc: a.debtUsdc,
      usdcInWallet: a.usdcInWallet,
      holdings: a.holdings.map((h) => ({
        ...h,
        maxWithdraw: h.isCollateral ? maxWithdraw(a.position, h.symbol, session) : h.pledged,
      })),
      quote: quote(a.position, session, m.usdcBorrowRateRay),
    });
  });
}
