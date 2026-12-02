// Borrow USDC against a real stock holding on Base mainnet, without sending anything.
//
// We take a wallet that actually holds a Coinbase stock token today and run the exact calls
// Capybara will ask a user to sign: approve, supply, use as collateral, borrow. They run through
// eth_simulateV1 in one block on top of the latest mainnet state, so the Aave contracts, the price
// feeds and the token rules are all real. Then we compare Aave's own health factor with the one
// our policy predicted. If they disagree, our numbers are wrong and the script fails.
//
//   pnpm simulate                       uses the default holder below
//   pnpm simulate 0xHolder NVDAc        any holder and stock
import { decodeFunctionResult, encodeFunctionData, formatUnits, getAddress, type Address, type Hex } from "viem";
import {
  AAVE_V4_BASE,
  baseClient,
  availableToBorrow,
  checkBorrow,
  erc20Abi,
  healthFactorBps,
  marketSession,
  readMarket,
  spokeAbi,
  usdToUsdc,
  usdcToUsd,
  type Position,
} from "@capybara/core";

const holder = getAddress(process.argv[2] ?? "0xf668e21993f0acd7ab00bb1cfbaed0df28a3c8ec");
const symbol = process.argv[3] ?? "NVDAc";
const spoke = AAVE_V4_BASE.mag7Spoke as Address;

const client = baseClient();
const block = await client.getBlock();
const market = await readMarket(client);
const stock = market.reserves.find((r) => r.symbol === symbol);
const usdc = market.reserves.find((r) => r.reserveId === market.usdcReserveId);
if (!stock || !usdc) throw new Error(`${symbol} or USDC is not on the spoke`);

const balance = await client.readContract({ address: stock.underlying, abi: erc20Abi, functionName: "balanceOf", args: [holder] });
if (balance === 0n) throw new Error(`${holder} holds no ${symbol}`);

// Use up to one share so the example stays small.
const oneShare = 10n ** BigInt(stock.decimals);
const amount = balance < oneShare ? balance : oneShare;

const position: Position = {
  collateral: [{ symbol, amount, decimals: stock.decimals, price: stock.price, collateralFactorBps: stock.collateralFactorBps }],
  debt: 0n,
};
const session = marketSession(Number(block.timestamp), stock.priceUpdatedAt);
// Ask for 90% of what policy offers, then let policy confirm it.
const max = availableToBorrow(position, session);
const borrowUsd = (max * 9n) / 10n;
const decision = checkBorrow(position, borrowUsd, session);
if (!decision.ok) throw new Error(`policy refused: ${decision.reason}`);
const borrowUsdc = usdToUsdc(borrowUsd);

const call = (to: Address, data: Hex) => ({ from: holder, to, data });
const calls = [
  call(stock.underlying, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [spoke, amount] })),
  call(spoke, encodeFunctionData({ abi: spokeAbi, functionName: "supply", args: [BigInt(stock.reserveId), amount, holder] })),
  call(spoke, encodeFunctionData({ abi: spokeAbi, functionName: "setUsingAsCollateral", args: [BigInt(stock.reserveId), true, holder] })),
  call(spoke, encodeFunctionData({ abi: spokeAbi, functionName: "borrow", args: [BigInt(usdc.reserveId), borrowUsdc, holder] })),
  call(usdc.underlying, encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [holder] })),
  call(spoke, encodeFunctionData({ abi: spokeAbi, functionName: "getUserAccountData", args: [holder] })),
];
const usdcBefore = await client.readContract({ address: usdc.underlying, abi: erc20Abi, functionName: "balanceOf", args: [holder] });

const [simulated] = await client.simulateBlocks({ blocks: [{ calls }], validation: false });
const results = simulated!.calls;
const names = ["approve", "supply", "setUsingAsCollateral", "borrow", "USDC.balanceOf", "getUserAccountData"];

console.log(`Base block ${block.number} (${new Date(Number(block.timestamp) * 1000).toISOString()}), market ${session}`);
console.log(`Holder ${holder} has ${formatUnits(balance, stock.decimals)} ${symbol}; pledging ${formatUnits(amount, stock.decimals)}`);
console.log(`${symbol} price $${formatUnits(stock.price, stock.priceDecimals)}, Aave limit ${stock.collateralFactorBps / 100}%`);
console.log(`Policy offers $${formatUnits(max, 8)}; borrowing $${formatUnits(borrowUsd, 8)} (${formatUnits(borrowUsdc, 6)} USDC)\n`);

let failed = false;
results.forEach((r, i) => {
  const ok = r.status === "success";
  if (!ok) failed = true;
  console.log(`${ok ? "ok  " : "FAIL"} ${names[i]!.padEnd(22)} gas ${String(r.gasUsed).padStart(7)}  logs ${r.logs?.length ?? 0}${ok ? "" : `  ${r.error?.message ?? ""}`}`);
});
if (failed) process.exit(1);

const usdcAfter = BigInt(results[4]!.data);
const account = decodeFunctionResult({ abi: spokeAbi, functionName: "getUserAccountData", data: results[5]!.data });
const ourHf = healthFactorBps({ ...position, debt: usdcToUsd(borrowUsdc) })!;
const aaveHf = account.healthFactor; // WAD
console.log(`\nUSDC in wallet: ${formatUnits(usdcBefore, 6)} -> ${formatUnits(usdcAfter, 6)} (+${formatUnits(usdcAfter - usdcBefore, 6)})`);
console.log(`Health factor  Aave: ${formatUnits(aaveHf, 18)}   Capybara policy: ${Number(ourHf) / 10_000}`);
const diff = Math.abs(Number(formatUnits(aaveHf, 18)) - Number(ourHf) / 10_000);
if (usdcAfter - usdcBefore !== borrowUsdc) throw new Error("wallet did not receive exactly the borrowed USDC");
if (diff > 0.001) throw new Error(`health factor mismatch: ${diff}`);
console.log(`Match within ${diff.toFixed(6)}. The borrow works on today's mainnet state.`);
