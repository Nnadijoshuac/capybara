import { handle, json, market } from "@/lib/server";

export const dynamic = "force-dynamic";

// The stocks Capybara can lend against today, straight from the Aave spoke on Base.
export function GET() {
  return handle(async () => {
    const m = await market();
    return json({
      readAt: m.readAt,
      rateRay: m.usdcBorrowRateRay,
      usdcAvailable: m.usdcLiquidity,
      stocks: m.reserves
        .filter((r) => !r.borrowable)
        .map((r) => ({
          reserveId: r.reserveId,
          symbol: r.symbol,
          token: r.underlying,
          decimals: r.decimals,
          price: r.price,
          priceUpdatedAt: r.priceUpdatedAt,
          limitBps: r.collateralFactorBps,
          paused: r.paused,
          frozen: r.frozen,
        })),
    });
  });
}
