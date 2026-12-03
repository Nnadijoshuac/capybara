import { availableToBorrow, marketSession, quote, usdToUsdc, type Position } from "@capybara/core";
import { cost, pct, shares, ticker, usd, spoken as usdc } from "@/lib/format";
import { account, handle, json, market, parseAddress } from "@/lib/server";

export const dynamic = "force-dynamic";

// GET /api/agent/position/0x…
// One wallet's loan in a sentence or two, for an agent to read out: what is owed, what is locked,
// how far the price can fall, what it costs, and how much more is on offer.
export function GET(_: Request, ctx: { params: Promise<{ wallet: string }> }) {
  return handle(async () => {
    const user = parseAddress((await ctx.params).wallet);
    const [m, a] = await Promise.all([market(), account(user)]);
    const session = marketSession(m.readAt, a.oldestPriceUpdate);
    const q = quote(a.position, session, m.usdcBorrowRateRay);
    const owned = a.holdings.filter((h) => h.inWallet > 0n || h.pledged > 0n);
    // What is on offer if every share in the wallet were locked too, the way the app's Max does it.
    const everything: Position = {
      debt: a.position.debt,
      collateral: owned.flatMap((h) => {
        const r = m.reserves.find((x) => x.reserveId === h.reserveId);
        const amount = h.inWallet + (h.isCollateral ? h.pledged : 0n);
        return r && amount > 0n ? [{ symbol: h.symbol, amount, decimals: h.decimals, price: r.price, collateralFactorBps: r.collateralFactorBps }] : [];
      }),
    };
    const more = availableToBorrow(everything, session);
    const locked = a.holdings.filter((h) => h.pledged > 0n).map((h) => `${shares(h.pledged, h.decimals)} ${ticker(h.symbol)}`);

    let say: string;
    if (owned.length === 0) {
      const list = m.reserves.filter((r) => !r.borrowable).map((r) => ticker(r.symbol)).join(", ");
      say = `This wallet holds none of the stocks Capybara lends against (${list}).`;
    } else if (a.debtUsdc === 0n) {
      say = `No loan. Up to ${usd(more)} is available against ${owned.map((h) => ticker(h.symbol)).join(", ")}${locked.length ? `, with ${locked.join(" and ")} already locked` : ""}.`;
    } else {
      const worst = q.stocks
        .filter((s) => s.dropToLiquidationBps !== null)
        .sort((x, y) => Number((x.dropToLiquidationBps ?? 0n) - (y.dropToLiquidationBps ?? 0n)))[0];
      say = [
        `Owes ${usdc(a.debtUsdc)} against ${locked.join(" and ")}.`,
        worst?.liquidationPrice ? `Safe unless ${ticker(worst.symbol)} falls below ${usd(worst.liquidationPrice)}, ${pct(worst.dropToLiquidationBps ?? 0n)} under today.` : "",
        `Costs about ${cost(q.weeklyCost)} a week.`,
        more > 0n ? `Up to ${usd(more)} more is available.` : "",
        session === "closed" ? "The stock market is closed, so Capybara offers less until it opens." : "",
      ]
        .filter(Boolean)
        .join(" ");
    }

    return json({
      ok: true,
      say,
      wallet: user,
      owesUsdc: a.debtUsdc,
      availableUsdc: usdToUsdc(more),
      usdcInWallet: a.usdcInWallet,
      session,
    });
  });
}
