// Numbers as people read them. Money from the API is bigint: USD with 8 decimals, USDC with 6,
// stock tokens with their own decimals.

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 8-decimal USD to "$1,234.56". */
export const usd = (v: bigint) => dollars.format(Number(v) / 1e8);
/** USDC base units to "$1,234.56". */
export const usdc = (v: bigint) => dollars.format(Number(v) / 1e6);
/** The way people say an amount: "$250", or "$250.40" when there are cents. */
export const spoken = (v: bigint) => usdc(v).replace(/\.00$/, "");
/** A weekly cost: shows cents under a dollar ("5¢"), dollars above. */
export const cost = (v: bigint) => (v < 100_000_000n ? `${Math.max(1, Math.round(Number(v) / 1e6))}¢` : usd(v));
/** Raw token units to a short share count. */
export const shares = (v: bigint, decimals: number) => {
  const n = Number(v) / 10 ** decimals;
  return n.toLocaleString("en-US", { maximumFractionDigits: n < 1 ? 4 : 2 });
};
/** Basis points to "34%". */
export const pct = (bps: bigint | number) => `${Math.round(Number(bps) / 100)}%`;
/** "NVDAc" to "NVDA": the c marks Coinbase's token, people know the ticker. */
export const ticker = (symbol: string) => symbol.replace(/c$/, "");
/** Dollars typed by a person ("12.50") to USDC base units. Returns null if it is not a clean amount. */
export function parseDollars(input: string): bigint | null {
  const m = input.trim().replace(/[$,]/g, "").match(/^(\d{0,9})(?:\.(\d{0,6}))?$/);
  if (!m || (m[1] === "" && !m[2])) return null;
  return BigInt(m[1] || "0") * 1_000_000n + BigInt((m[2] ?? "").padEnd(6, "0") || "0");
}
