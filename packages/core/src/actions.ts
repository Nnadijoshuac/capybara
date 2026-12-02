import { encodeFunctionData, maxUint256, type Address, type Hex } from "viem";
import { erc20Abi, spokeAbi } from "./abi";
import type { Market } from "./market";

// The transactions behind each button. A user signs them as one batch (EIP-5792 wallet_sendCalls,
// which Base Account and Coinbase Smart Wallet execute atomically), so "Get cash" is one tap and
// either everything happens or nothing does.

export type Call = { to: Address; data: Hex; value?: bigint };

const reserve = (market: Market, reserveId: number) => {
  const r = market.reserves.find((x) => x.reserveId === reserveId);
  if (!r) throw new Error(`reserve ${reserveId} is not on the spoke`);
  return r;
};

const usdcReserve = (market: Market) => {
  if (market.usdcReserveId === null) throw new Error("USDC reserve missing from the spoke");
  return reserve(market, market.usdcReserveId);
};

/** Pledge `amount` of a stock and borrow `borrowUsdc` against it, in one batch.
 *  `amount` may be 0 when the stock is already pledged and the user only wants more cash. */
export function borrowCalls(market: Market, user: Address, stockReserveId: number, amount: bigint, borrowUsdc: bigint): Call[] {
  const stock = reserve(market, stockReserveId);
  const usdc = usdcReserve(market);
  const calls: Call[] = [];
  if (amount > 0n) {
    calls.push(
      { to: stock.underlying, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [market.spoke, amount] }) },
      { to: market.spoke, data: encodeFunctionData({ abi: spokeAbi, functionName: "supply", args: [BigInt(stock.reserveId), amount, user] }) },
      { to: market.spoke, data: encodeFunctionData({ abi: spokeAbi, functionName: "setUsingAsCollateral", args: [BigInt(stock.reserveId), true, user] }) },
    );
  }
  if (borrowUsdc > 0n) {
    calls.push({ to: market.spoke, data: encodeFunctionData({ abi: spokeAbi, functionName: "borrow", args: [BigInt(usdc.reserveId), borrowUsdc, user] }) });
  }
  return calls;
}

/** Pay back `repayUsdc` of the loan. Pass `"all"` to clear the debt including interest accrued
 *  up to the block it lands in: Aave V4 caps an oversized repay at what is owed. */
export function repayCalls(market: Market, user: Address, repayUsdc: bigint | "all", walletUsdc: bigint): Call[] {
  const usdc = usdcReserve(market);
  // For "all" we approve and send the whole wallet balance; the spoke only pulls what is owed.
  const amount = repayUsdc === "all" ? walletUsdc : repayUsdc;
  return [
    { to: usdc.underlying, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [market.spoke, amount] }) },
    { to: market.spoke, data: encodeFunctionData({ abi: spokeAbi, functionName: "repay", args: [BigInt(usdc.reserveId), repayUsdc === "all" ? maxUint256 : amount, user] }) },
  ];
}

/** Take pledged stock back to the wallet. Pass `"all"` to withdraw everything supplied. */
export function withdrawCalls(market: Market, user: Address, stockReserveId: number, amount: bigint | "all"): Call[] {
  const stock = reserve(market, stockReserveId);
  return [
    { to: market.spoke, data: encodeFunctionData({ abi: spokeAbi, functionName: "withdraw", args: [BigInt(stock.reserveId), amount === "all" ? maxUint256 : amount, user] }) },
  ];
}
