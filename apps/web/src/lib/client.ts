// What the browser gets back from /api. Amounts arrive as decimal strings (they are bigints on the
// server) and are turned back into bigints here, at the edge.
import type { Address, Hex } from "viem";

export type Holding = {
  reserveId: number;
  symbol: string;
  token: Address;
  decimals: number;
  inWallet: bigint;
  pledged: bigint;
  isCollateral: boolean;
  maxWithdraw: bigint;
};

export type StockLine = { symbol: string; value: bigint; price: bigint; liquidationPrice: bigint | null; dropToLiquidationBps: bigint | null };

export type Quote = {
  session: "open" | "closed";
  collateralValue: bigint;
  ceiling: bigint;
  aaveLimit: bigint;
  owed: bigint;
  available: bigint;
  rateBps: number;
  weeklyCost: bigint;
  safeUnlessDropBps: bigint | null;
  stocks: StockLine[];
};

export type MarketStock = { reserveId: number; symbol: string; token: Address; decimals: number; price: bigint; priceUpdatedAt: number; limitBps: number; paused: boolean; frozen: boolean };
export type Market = { readAt: number; rateRay: bigint; usdcAvailable: bigint; stocks: MarketStock[] };
export type Account = { user: Address; session: "open" | "closed"; debtUsdc: bigint; usdcInWallet: bigint; holdings: Holding[]; quote: Quote };
export type Call = { to: Address; data: Hex; value?: bigint };
export type ActionResult =
  | { ok: true; calls: Call[]; gasUsed: bigint; quoteAfter: Quote }
  | { ok: false; reason: string; message?: string; maxBorrowUsd?: bigint; maxWithdraw?: bigint; neededUsdc?: bigint };

const BIG = new Set([
  "inWallet", "pledged", "maxWithdraw", "value", "price", "liquidationPrice", "dropToLiquidationBps", "collateralValue", "ceiling",
  "aaveLimit", "owed", "available", "weeklyCost", "safeUnlessDropBps", "rateRay", "usdcAvailable", "debtUsdc", "usdcInWallet",
  "gasUsed", "maxBorrowUsd", "neededUsdc", "inWalletUsdc",
]);

async function read<T>(res: Response): Promise<T> {
  const text = await res.text();
  return JSON.parse(text, function (key, v) {
    if (BIG.has(key) && typeof v === "string" && /^-?\d+$/.test(v)) return BigInt(v);
    return v;
  }) as T;
}

export class ApiError extends Error {}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new ApiError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `request failed (${res.status})`);
  return read<T>(res);
}

async function post(path: string, body: unknown): Promise<ActionResult> {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (res.status === 400) throw new ApiError(((await res.json()) as { error: string }).error);
  if (!res.ok && res.status !== 409) throw new ApiError(`request failed (${res.status})`);
  return read<ActionResult>(res);
}

export const api = {
  market: () => get<Market>("/api/market"),
  account: (user: Address) => get<Account>(`/api/account/${user}`),
  borrow: (b: { user: Address; reserveId: number; pledge: bigint; borrowUsdc: bigint }) =>
    post("/api/borrow", { ...b, pledge: b.pledge.toString(), borrowUsdc: b.borrowUsdc.toString() }),
  repay: (b: { user: Address; amount: bigint | "all" }) => post("/api/repay", { ...b, amount: b.amount === "all" ? "all" : b.amount.toString() }),
  withdraw: (b: { user: Address; reserveId: number; amount: bigint | "all" }) =>
    post("/api/withdraw", { ...b, amount: b.amount === "all" ? "all" : b.amount.toString() }),
};
