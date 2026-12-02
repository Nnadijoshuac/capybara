import type { Address } from "viem";
import { AAVE_V4_BASE } from "./addresses";
import { erc20Abi, feedAbi, hubAbi, oracleAbi, spokeAbi } from "./abi";
import type { BaseClient } from "./client";

export type Reserve = {
  reserveId: number;
  underlying: Address;
  symbol: string;
  decimals: number;
  hub: Address;
  assetId: number;
  /** Share of this asset's value that counts toward borrowing, in basis points. In Aave V4 this is
   *  also the liquidation threshold: there is no gap between "max borrow" and "liquidated". */
  collateralFactorBps: number;
  maxLiquidationBonusBps: number;
  borrowable: boolean;
  paused: boolean;
  frozen: boolean;
  /** USD price from the spoke's oracle, scaled by `priceDecimals`. */
  price: bigint;
  priceDecimals: number;
  /** The Chainlink feed behind the price, and when it last published. A stale `updatedAt` on a
   *  weekend is normal: the feeds hold Friday's close until Sunday evening. */
  priceSource: Address;
  priceUpdatedAt: number;
  supplied: bigint;
  debt: bigint;
};

export type Market = {
  spoke: Address;
  oracle: Address;
  reserves: Reserve[];
  /** USDC that can be borrowed right now, in USDC base units. */
  usdcLiquidity: bigint;
  usdcReserveId: number | null;
  /** Current yearly USDC borrow rate, RAY (1e27 = 100%). Variable: it moves with pool usage. */
  usdcBorrowRateRay: bigint;
  readAt: number;
};

const spoke = AAVE_V4_BASE.mag7Spoke as Address;

export async function readMarket(client: BaseClient): Promise<Market> {
  const [count, oracle] = await Promise.all([
    client.readContract({ address: spoke, abi: spokeAbi, functionName: "getReserveCount" }),
    client.readContract({ address: spoke, abi: spokeAbi, functionName: "ORACLE" }),
  ]);
  const priceDecimals = await client.readContract({ address: oracle, abi: oracleAbi, functionName: "decimals" });

  const reserves = await Promise.all(
    Array.from({ length: Number(count) }, async (_, reserveId) => {
      const id = BigInt(reserveId);
      const [r, cfg, supplied, debt, price, source] = await Promise.all([
        client.readContract({ address: spoke, abi: spokeAbi, functionName: "getReserve", args: [id] }),
        client.readContract({ address: spoke, abi: spokeAbi, functionName: "getReserveConfig", args: [id] }),
        client.readContract({ address: spoke, abi: spokeAbi, functionName: "getReserveSuppliedAssets", args: [id] }),
        client.readContract({ address: spoke, abi: spokeAbi, functionName: "getReserveTotalDebt", args: [id] }),
        client.readContract({ address: oracle, abi: oracleAbi, functionName: "getReservePrice", args: [id] }),
        client.readContract({ address: oracle, abi: oracleAbi, functionName: "getReserveSource", args: [id] }),
      ]);
      const [dyn, symbol, round] = await Promise.all([
        client.readContract({ address: spoke, abi: spokeAbi, functionName: "getDynamicReserveConfig", args: [id, r.dynamicConfigKey] }),
        client.readContract({ address: r.underlying, abi: erc20Abi, functionName: "symbol" }),
        client.readContract({ address: source, abi: feedAbi, functionName: "latestRoundData" }).catch(() => null),
      ]);
      return {
        reserveId,
        underlying: r.underlying,
        symbol,
        decimals: r.decimals,
        hub: r.hub,
        assetId: r.assetId,
        collateralFactorBps: dyn.collateralFactor,
        maxLiquidationBonusBps: dyn.maxLiquidationBonus,
        borrowable: cfg.borrowable,
        paused: cfg.paused,
        frozen: cfg.frozen,
        price,
        priceDecimals,
        priceSource: source,
        priceUpdatedAt: round ? Number(round[3]) : 0,
        supplied,
        debt,
      } satisfies Reserve;
    }),
  );

  const usdc = reserves.find((r) => r.borrowable);
  const [usdcLiquidity, usdcBorrowRateRay] = usdc
    ? await Promise.all([
        client.readContract({ address: usdc.hub, abi: hubAbi, functionName: "getAssetLiquidity", args: [BigInt(usdc.assetId)] }),
        client.readContract({ address: usdc.hub, abi: hubAbi, functionName: "getAssetDrawnRate", args: [BigInt(usdc.assetId)] }),
      ])
    : [0n, 0n];

  return { spoke, oracle, reserves, usdcLiquidity, usdcBorrowRateRay, usdcReserveId: usdc?.reserveId ?? null, readAt: Math.floor(Date.now() / 1000) };
}
