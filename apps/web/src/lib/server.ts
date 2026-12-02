import "server-only";
import { getAddress, isAddress, type Address } from "viem";
import { baseClient, readAccount, readMarket, type Market } from "@capybara/core";

// One Base client per server process. The RPC URL (with its key) never reaches the browser.
export const client = baseClient(process.env.BASE_RPC_URL);

// Prices and rates move slowly next to a page view; a few seconds of reuse keeps us inside the
// free RPC tier without showing anything meaningfully old. Money routes always read fresh.
let cached: { market: Market; at: number } | null = null;
export async function market(maxAgeMs = 5_000): Promise<Market> {
  if (cached && Date.now() - cached.at < maxAgeMs) return cached.market;
  const m = await readMarket(client);
  cached = { market: m, at: Date.now() };
  return m;
}

export async function account(user: Address, fresh = false) {
  return readAccount(client, await market(fresh ? 0 : 5_000), user);
}

/** JSON that can carry bigints: they go out as decimal strings. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, (_, v) => (typeof v === "bigint" ? v.toString() : v)), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export class BadRequest extends Error {}

export function parseAddress(v: unknown): Address {
  if (typeof v !== "string" || !isAddress(v)) throw new BadRequest("not a valid address");
  return getAddress(v);
}

/** A non-negative integer amount sent as a decimal string (raw token units). */
export function parseAmount(v: unknown, field: string): bigint {
  if (typeof v !== "string" || !/^\d{1,40}$/.test(v)) throw new BadRequest(`${field} must be a whole number as a string`);
  return BigInt(v);
}

/** A reserve id on the spoke: a small non-negative integer. */
export function parseReserveId(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 255) throw new BadRequest("reserveId must be a whole number from the market list");
  return n;
}

/** Remove API keys from anything that quotes an RPC URL. */
export function redact(text: string): string {
  return text.replace(/(\/v2\/)[A-Za-z0-9_-]+/g, "$1[key]");
}

export function handle(fn: () => Promise<Response>): Promise<Response> {
  return fn().catch((e: unknown) => {
    if (e instanceof BadRequest) return json({ error: e.message }, 400);
    // viem errors quote the RPC URL, and a keyed URL carries the key. Never let it reach the logs.
    console.error(redact(e instanceof Error ? `${e.name}: ${e.message}` : String(e)));
    return json({ error: "something went wrong reading Base, try again" }, 502);
  });
}
