// Prints the live Equities Hub on Base: which stocks it takes, how much each counts toward a loan,
// its price and how fresh that price is, and how much USDC is available to borrow.
import { formatUnits } from "viem";
import { baseClient, readMarket } from "@capybara/core";

const client = baseClient();
const block = await client.getBlockNumber();
const m = await readMarket(client);

console.log(`Base block ${block}, spoke ${m.spoke}, oracle ${m.oracle}\n`);
const rows = m.reserves.map((r) => ({
  id: r.reserveId,
  symbol: r.symbol,
  token: r.underlying,
  "limit %": r.collateralFactorBps / 100,
  borrowable: r.borrowable,
  paused: r.paused,
  frozen: r.frozen,
  "price $": Number(formatUnits(r.price, r.priceDecimals)).toFixed(2),
  "price age h": r.priceUpdatedAt ? ((m.readAt - r.priceUpdatedAt) / 3600).toFixed(1) : "?",
  supplied: Number(formatUnits(r.supplied, r.decimals)).toFixed(2),
  debt: Number(formatUnits(r.debt, r.decimals)).toFixed(2),
}));
console.table(rows);
const usdc = m.reserves.find((r) => r.reserveId === m.usdcReserveId);
console.log(`USDC borrow rate: ${(Number(m.usdcBorrowRateRay) / 1e25).toFixed(2)}% a year`);
console.log(`USDC available to borrow: ${usdc ? formatUnits(m.usdcLiquidity, usdc.decimals) : "?"}`);
