// The whole life of a Capybara loan on Base mainnet state, without sending anything.
//
// Block 1 (now):        pledge one share, borrow what policy offers.
// Block 2 (+7 days):    pay back everything owed, take the share back.
//
// Both blocks run through eth_simulateV1 on top of the latest real state; block 2 has its clock
// moved a week forward so interest actually accrues. The script fails unless the wallet ends
// with exactly the stock it started with and the debt at zero.
//
//   pnpm roundtrip [holder] [stock]
import { decodeFunctionResult, encodeFunctionData, formatUnits, getAddress, type Address, type Hex } from "viem";
import {
  availableToBorrow,
  baseClient,
  borrowCalls,
  erc20Abi,
  marketSession,
  readMarket,
  repayCalls,
  spokeAbi,
  usdToUsdc,
  withdrawCalls,
  type Call,
  type Position,
} from "@capybara/core";

const holder = getAddress(process.argv[2] ?? "0xf668e21993f0acd7ab00bb1cfbaed0df28a3c8ec");
const symbol = process.argv[3] ?? "NVDAc";
const WEEK = 7n * 24n * 3600n;

const client = baseClient();
const block = await client.getBlock();
const market = await readMarket(client);
const stock = market.reserves.find((r) => r.symbol === symbol);
const usdc = market.reserves.find((r) => r.reserveId === market.usdcReserveId);
if (!stock || !usdc) throw new Error(`${symbol} or USDC is not on the spoke`);

const read = (to: Address, data: Hex): Call => ({ to, data });
const stockBalance = () => read(stock.underlying, encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [holder] }));
const usdcBalance = () => read(usdc.underlying, encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [holder] }));
const debt = () => read(market.spoke, encodeFunctionData({ abi: spokeAbi, functionName: "getUserTotalDebt", args: [BigInt(usdc.reserveId), holder] }));

const startStock = await client.readContract({ address: stock.underlying, abi: erc20Abi, functionName: "balanceOf", args: [holder] });
const startUsdc = await client.readContract({ address: usdc.underlying, abi: erc20Abi, functionName: "balanceOf", args: [holder] });
const amount = 10n ** BigInt(stock.decimals) <= startStock ? 10n ** BigInt(stock.decimals) : startStock;
if (amount === 0n) throw new Error(`${holder} holds no ${symbol}`);

const position: Position = {
  collateral: [{ symbol, amount, decimals: stock.decimals, price: stock.price, collateralFactorBps: stock.collateralFactorBps }],
  debt: 0n,
};
const session = marketSession(Number(block.timestamp), stock.priceUpdatedAt);
const borrowUsdc = usdToUsdc(availableToBorrow(position, session));

const day0 = [...borrowCalls(market, holder, stock.reserveId, amount, borrowUsdc), debt()];
// startUsdc + borrowUsdc is the most the wallet could hold in block 2; repay pulls only what is owed.
const day7 = [
  debt(),
  ...repayCalls(market, holder, "all", startUsdc + borrowUsdc),
  ...withdrawCalls(market, holder, stock.reserveId, "all"),
  debt(),
  stockBalance(),
  usdcBalance(),
];

const asFrom = (calls: Call[]) => calls.map((c) => ({ ...c, from: holder }));
const [b1, b2] = await client.simulateBlocks({
  validation: false,
  blocks: [
    { calls: asFrom(day0) },
    { calls: asFrom(day7), blockOverrides: { time: block.timestamp + WEEK } },
  ],
});

const report = (label: string, calls: { status: string; gasUsed: bigint; error?: { message?: string } }[]) => {
  calls.forEach((c, i) => console.log(`${c.status === "success" ? "ok  " : "FAIL"} ${label} #${i} gas ${c.gasUsed}${c.status === "success" ? "" : `  ${c.error?.message ?? ""}`}`));
  return calls.every((c) => c.status === "success");
};
const ok = report("day 0", b1!.calls) && report("day 7", b2!.calls);
if (!ok) process.exit(1);

const num = (data: Hex, fn: "getUserTotalDebt" | "balanceOf") =>
  fn === "balanceOf"
    ? decodeFunctionResult({ abi: erc20Abi, functionName: "balanceOf", data })
    : decodeFunctionResult({ abi: spokeAbi, functionName: "getUserTotalDebt", data });
const debtDay0 = num(b1!.calls.at(-1)!.data, "getUserTotalDebt");
const debtDay7 = num(b2!.calls[0]!.data, "getUserTotalDebt");
const debtAfter = num(b2!.calls.at(-3)!.data, "getUserTotalDebt");
const endStock = num(b2!.calls.at(-2)!.data, "balanceOf");
const endUsdc = num(b2!.calls.at(-1)!.data, "balanceOf");

console.log(`\nBase block ${block.number}, market ${session}. ${holder}`);
console.log(`Pledged ${formatUnits(amount, stock.decimals)} ${symbol} at $${formatUnits(stock.price, stock.priceDecimals)}, borrowed ${formatUnits(borrowUsdc, 6)} USDC`);
console.log(`Owed on day 0: ${formatUnits(debtDay0, 6)} USDC (Aave rounds debt up, so this can sit 0.000001 above what was received)`);
console.log(`Owed on day 7: ${formatUnits(debtDay7, 6)} USDC. Cost of the loan: ${formatUnits(debtDay7 - borrowUsdc, 6)} USDC`);
console.log(`After repay: owed ${formatUnits(debtAfter, 6)}. ${symbol} back in wallet: ${formatUnits(endStock, stock.decimals)} (started ${formatUnits(startStock, stock.decimals)})`);
console.log(`USDC in wallet: ${formatUnits(startUsdc, 6)} -> ${formatUnits(endUsdc, 6)} (net cost ${formatUnits(startUsdc - endUsdc, 6)})`);

if (debtAfter !== 0n) throw new Error("debt left after repaying everything");
if (endStock !== startStock) throw new Error("stock did not all come back");
// The wallet received borrowUsdc and paid back debtDay7, so it should be down by exactly the difference.
if (startUsdc - endUsdc !== debtDay7 - borrowUsdc) throw new Error("net cost is not exactly what was owed minus what was received");
console.log("Round trip complete: all stock returned, debt cleared, the only cost was a week of interest.");
