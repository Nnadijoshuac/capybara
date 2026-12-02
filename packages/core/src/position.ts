import type { Address } from "viem";
import { erc20Abi, spokeAbi } from "./abi";
import type { BaseClient } from "./client";
import type { Market } from "./market";
import { usdcToUsd, type Collateral, type Position } from "./policy";

export type Holding = {
  reserveId: number;
  symbol: string;
  token: Address;
  decimals: number;
  /** Stock tokens in the user's wallet, not yet pledged. */
  inWallet: bigint;
  /** Stock tokens supplied to Aave. */
  pledged: bigint;
  /** Whether the pledged amount counts as collateral. Supplied but not collateral is possible. */
  isCollateral: boolean;
};

export type Account = {
  user: Address;
  holdings: Holding[];
  /** USDC owed to Aave, in USDC base units, including interest so far. */
  debtUsdc: bigint;
  usdcInWallet: bigint;
  /** What policy sees: only the stock actually counted as collateral, and the debt. */
  position: Position;
  /** Oldest price update among stocks the user holds or has pledged. Drives the market session. */
  oldestPriceUpdate: number;
};

/** Read everything Capybara needs to know about one wallet, from the chain. */
export async function readAccount(client: BaseClient, market: Market, user: Address): Promise<Account> {
  const stocks = market.reserves.filter((r) => !r.borrowable);
  const usdc = market.reserves.find((r) => r.reserveId === market.usdcReserveId);
  if (!usdc) throw new Error("USDC reserve missing from the spoke");

  const holdings = await Promise.all(
    stocks.map(async (r) => {
      const id = BigInt(r.reserveId);
      const [inWallet, pledged, status] = await Promise.all([
        client.readContract({ address: r.underlying, abi: erc20Abi, functionName: "balanceOf", args: [user] }),
        client.readContract({ address: market.spoke, abi: spokeAbi, functionName: "getUserSuppliedAssets", args: [id, user] }),
        client.readContract({ address: market.spoke, abi: spokeAbi, functionName: "getUserReserveStatus", args: [id, user] }),
      ]);
      return { reserveId: r.reserveId, symbol: r.symbol, token: r.underlying, decimals: r.decimals, inWallet, pledged, isCollateral: status[0] } satisfies Holding;
    }),
  );

  const [debtUsdc, usdcInWallet] = await Promise.all([
    client.readContract({ address: market.spoke, abi: spokeAbi, functionName: "getUserTotalDebt", args: [BigInt(usdc.reserveId), user] }),
    client.readContract({ address: usdc.underlying, abi: erc20Abi, functionName: "balanceOf", args: [user] }),
  ]);

  const collateral: Collateral[] = holdings
    .filter((h) => h.pledged > 0n && h.isCollateral)
    .map((h) => {
      const r = stocks.find((s) => s.reserveId === h.reserveId)!;
      return { symbol: h.symbol, amount: h.pledged, decimals: h.decimals, price: r.price, collateralFactorBps: r.collateralFactorBps };
    });

  const relevant = stocks.filter((r) => holdings.some((h) => h.reserveId === r.reserveId && (h.inWallet > 0n || h.pledged > 0n)));
  const oldestPriceUpdate = relevant.length ? Math.min(...relevant.map((r) => r.priceUpdatedAt)) : market.readAt;

  return {
    user,
    holdings: holdings.filter((h) => h.inWallet > 0n || h.pledged > 0n),
    debtUsdc,
    usdcInWallet,
    position: { collateral, debt: usdcToUsd(debtUsdc) },
    oldestPriceUpdate,
  };
}
