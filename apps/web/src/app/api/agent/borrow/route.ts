import { marketSession, sharesToLock, usdcToUsd, type Call, type Quote } from "@capybara/core";
import { prepareBorrow } from "@/lib/borrow";
import { cost, parseDollars, pct, shares, ticker, usd, spoken as usdc } from "@/lib/format";
import { account, BadRequest, handle, json, market, parseAddress } from "@/lib/server";

export const dynamic = "force-dynamic";

// POST { wallet, stock, dollars }   e.g. { "wallet": "0x…", "stock": "NVDA", "dollars": "250" }
//
// The same loan the app offers, asked for the way a person or an agent would say it. Capybara
// works out how many shares to lock, runs the same checks and the same mainnet dry run as the app,
// and returns the transactions in the order they must be sent, each with a line saying what it
// does. Capybara never signs: the caller's own wallet (a Bankr wallet, say) sends them.
export function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const user = parseAddress(body.wallet);
    if (typeof body.stock !== "string") throw new BadRequest("stock must be a ticker such as NVDA");
    const want = typeof body.dollars === "string" || typeof body.dollars === "number" ? parseDollars(String(body.dollars)) : null;
    if (!want || want === 0n) throw new BadRequest("dollars must be an amount such as \"250\"");

    const m = await market(2_000);
    const name = body.stock.trim().toUpperCase().replace(/C$/, "");
    const stock = m.reserves.find((r) => !r.borrowable && ticker(r.symbol).toUpperCase() === name);
    if (!stock) {
      const list = m.reserves.filter((r) => !r.borrowable).map((r) => ticker(r.symbol));
      throw new BadRequest(`Capybara lends against ${list.join(", ")}. ${name} is not one of them.`);
    }

    const a = await account(user, true);
    const held = a.holdings.find((h) => h.reserveId === stock.reserveId);
    const inWallet = held?.inWallet ?? 0n;
    if (inWallet === 0n && !(held?.isCollateral && held.pledged > 0n)) {
      const t = ticker(stock.symbol);
      return json({ ok: false, reason: "no-stock", say: `This wallet holds no ${t} on Base, so there is nothing to borrow against.` }, 409);
    }
    const session = marketSession(m.readAt, Math.min(a.oldestPriceUpdate, stock.priceUpdatedAt));
    const pledge = sharesToLock(
      a.position,
      { decimals: stock.decimals, price: stock.price, limitBps: stock.collateralFactorBps },
      inWallet,
      usdcToUsd(want),
      session,
    );

    const r = await prepareBorrow(user, stock.reserveId, pledge, want);
    if (r.status !== 200) {
      const max = r.body.maxBorrowUsd as bigint | undefined;
      const say =
        r.body.reason === "over-offer" && max !== undefined
          ? `That is more than Capybara will lend against this wallet right now. The most is ${usd(max)}.`
          : (r.body.message as string | undefined) ?? "Base said no. Try a smaller amount.";
      return json({ ...r.body, say }, r.status);
    }

    const t = ticker(stock.symbol);
    const locked = shares(pledge, stock.decimals);
    const calls = r.body.calls as Call[];
    const steps = pledge > 0n
      ? [`Let Aave take ${locked} ${t}`, `Lock ${locked} ${t} on Aave`, `Use the ${t} as collateral`, `Borrow ${usdc(want)} USDC`]
      : [`Borrow ${usdc(want)} USDC`];
    const q = r.body.quoteAfter as Quote;
    const line = q.stocks.find((s) => s.symbol === stock.symbol);
    const safe =
      line?.liquidationPrice && (line.dropToLiquidationBps ?? 0n) < 9_500n
        ? `Safe unless ${t} falls below ${usd(line.liquidationPrice)}, ${pct(line.dropToLiquidationBps ?? 0n)} under today.`
        : "Safe unless the price falls almost to nothing.";

    return json({
      ok: true,
      say: [
        `Borrow ${usdc(want)} against ${pledge > 0n ? `${locked} of your ${shares(inWallet + (held?.isCollateral ? held.pledged : 0n), stock.decimals)} ${t}` : `the ${t} already locked`}.`,
        safe,
        `Costs about ${cost(q.weeklyCost)} a week at today's variable rate. Your shares stay yours; pay it back any time to unlock them.`,
      ].join(" "),
      chainId: 8453,
      transactions: calls.map((c, i) => ({ to: c.to, data: c.data, value: "0", chainId: 8453, description: steps[i] ?? "" })),
      checkedAt: new Date(Number(m.readAt) * 1000).toISOString(),
      session,
    });
  });
}
