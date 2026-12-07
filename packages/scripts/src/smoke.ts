// Checks a running Capybara (pnpm --filter @capybara/web dev, or a deployment) end to end:
// every page, every API route, the refusals and what US visitors may and may not do. Prints one line per check and
// exits non-zero if any fails.
//
//   pnpm smoke                         http://localhost:3100
//   pnpm smoke https://capybara.app    any deployment
const BASE = (process.argv.slice(2).find((a) => a.startsWith("http")) ?? "http://localhost:3100").replace(/\/$/, "");
// A wallet that holds NVDAc on Base and has no Aave loan, used read-only.
const HOLDER = "0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC";
const NVDA_RESERVE = 5;

let failed = 0;
async function check(name: string, run: () => Promise<string | true>) {
  try {
    const r = await run();
    if (r === true) console.log(`ok    ${name}`);
    else {
      failed++;
      console.log(`FAIL  ${name}: ${r}`);
    }
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}: ${(e as Error).message}`);
  }
}

const get = (path: string, headers: Record<string, string> = {}) => fetch(BASE + path, { headers });
const post = (path: string, body: unknown) =>
  fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const json = async (r: Response) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> });

await check("landing page loads", async () => ((await get("/")).status === 200 ? true : "not 200"));
await check("app page loads", async () => ((await get("/app")).status === 200 ? true : "not 200"));

await check("market lists the stocks with prices and the USDC rate", async () => {
  const { status, body } = await json(await get("/api/market"));
  const stocks = body.stocks as { symbol: string; price: string }[];
  if (status !== 200) return `status ${status}`;
  if (!stocks?.some((s) => s.symbol === "NVDAc")) return "no NVDAc";
  if (stocks.some((s) => BigInt(s.price) <= 0n)) return "a stock has no price";
  return BigInt(body.rateRay as string) > 0n ? true : "no rate";
});

await check("account reads a real holder", async () => {
  const { status, body } = await json(await get(`/api/account/${HOLDER}`));
  if (status !== 200) return `status ${status}`;
  return (body.holdings as unknown[]).length > 0 ? true : "holder shows no stock";
});

await check("account refuses a malformed address", async () => {
  return (await get("/api/account/0x123")).status === 400 ? true : "not 400";
});

await check("a sensible borrow is approved and dry-runs", async () => {
  const { status, body } = await json(await post("/api/borrow", { user: HOLDER, reserveId: NVDA_RESERVE, pledge: "100000000", borrowUsdc: "20000000" }));
  if (status !== 200 || body.ok !== true) return `status ${status} ${JSON.stringify(body)}`;
  return (body.calls as unknown[]).length === 4 ? true : "expected four calls";
});

await check("a greedy borrow is refused with the real maximum", async () => {
  const { status, body } = await json(await post("/api/borrow", { user: HOLDER, reserveId: NVDA_RESERVE, pledge: "100000000", borrowUsdc: "1000000000" }));
  return status === 409 && body.reason === "over-offer" && BigInt(body.maxBorrowUsd as string) > 0n ? true : `${status} ${JSON.stringify(body)}`;
});

await check("borrowing against stock the wallet does not hold is refused", async () => {
  const { status } = await json(await post("/api/borrow", { user: HOLDER, reserveId: NVDA_RESERVE, pledge: "10000000000000000", borrowUsdc: "1" }));
  return status === 400 ? true : `status ${status}`;
});

await check("borrowing against USDC itself is refused", async () => {
  const { status } = await json(await post("/api/borrow", { user: HOLDER, reserveId: 7, pledge: "1", borrowUsdc: "1" }));
  return status === 400 ? true : `status ${status}`;
});

await check("a malformed reserveId is refused", async () => {
  const { status } = await json(await post("/api/borrow", { user: HOLDER, reserveId: "x", pledge: "1", borrowUsdc: "1" }));
  return status === 400 ? true : `status ${status}`;
});

await check("an amount that is not a whole number is refused", async () => {
  const { status } = await json(await post("/api/borrow", { user: HOLDER, reserveId: NVDA_RESERVE, pledge: "1.5", borrowUsdc: "1" }));
  return status === 400 ? true : `status ${status}`;
});

await check("repaying with no loan says so", async () => {
  const { status, body } = await json(await post("/api/repay", { user: HOLDER, amount: "all" }));
  return status === 409 && body.reason === "nothing-owed" ? true : `${status} ${JSON.stringify(body)}`;
});

await check("withdrawing with nothing pledged says so", async () => {
  const { status } = await json(await post("/api/withdraw", { user: HOLDER, reserveId: NVDA_RESERVE, amount: "all" }));
  return status === 400 ? true : `status ${status}`;
});


// The agent endpoints Bankr calls: plain tickers and dollars in, a sentence and ordered transactions out.
await check("agent: a sensible borrow comes back as ordered transactions with a line each", async () => {
  const { status, body } = await json(await post("/api/agent/borrow", { wallet: HOLDER, stock: "nvda", dollars: "250" }));
  const txs = body.transactions as { to: string; data: string; chainId: number; description: string }[] | undefined;
  if (status !== 200 || !body.ok || !txs) return `status ${status}: ${JSON.stringify(body).slice(0, 160)}`;
  if (txs.length !== 4 || txs.some((t) => !t.data.startsWith("0x") || t.chainId !== 8453 || !t.description)) return "transactions malformed";
  return String(body.say).includes("Safe unless") ? true : "say has no safe line";
});
await check("agent: a greedy borrow is refused with the maximum in words", async () => {
  const { status, body } = await json(await post("/api/agent/borrow", { wallet: HOLDER, stock: "NVDA", dollars: "999999" }));
  return status === 409 && String(body.say).includes("The most is") ? true : `status ${status}`;
});
await check("agent: a stock the wallet does not hold is refused plainly", async () => {
  const { status, body } = await json(await post("/api/agent/borrow", { wallet: HOLDER, stock: "AAPL", dollars: "10" }));
  return status === 409 && body.reason === "no-stock" ? true : `status ${status} ${body.reason}`;
});
await check("agent: a ticker Capybara does not lend against is named", async () => {
  const { status, body } = await json(await post("/api/agent/borrow", { wallet: HOLDER, stock: "PEPE", dollars: "10" }));
  return status === 400 && String(body.error).includes("NVDA") ? true : `status ${status}`;
});
await check("agent: position reads out what is on offer", async () => {
  const { status, body } = await json(await get(`/api/agent/position/${HOLDER}`));
  return status === 200 && String(body.say).startsWith("No loan. Up to $") ? true : `status ${status}: ${body.say}`;
});
await check("agent: repaying with no loan says so", async () => {
  const { status, body } = await json(await post("/api/agent/repay", { wallet: HOLDER, dollars: "all" }));
  return status === 409 && body.reason === "nothing-owed" ? true : `status ${status}`;
});

// On a deployment Vercel sets x-vercel-ip-country itself from the real IP and ignores the one we
// send, so the US block can only be exercised against a local server.
const local = /localhost|127\.0\.0\.1/.test(BASE);
if (!local) console.log("skip  US block: Vercel sets the visitor's country itself, so it cannot be faked from here");
const US = { "x-vercel-ip-country": "US" };
const postUS = (path: string, body: unknown) =>
  fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json", ...US }, body: JSON.stringify(body) });
// Any wallet but the preview one. Its key is irrelevant: the request must not even be built.
const STRANGER = "0x000000000000000000000000000000000000dEaD";

if (local) await check("US visitors can see the landing page and the app", async () => {
  const a = (await get("/", US)).status, b = (await get("/app", US)).status;
  return a === 200 && b === 200 ? true : `landing ${a}, app ${b}`;
});
if (local) await check("US visitors can read the market", async () => {
  return (await get("/api/market", US)).status === 200 ? true : "not 200";
});
if (local) await check("US visitors can run the preview", async () => {
  const r = await postUS("/api/borrow", { user: HOLDER, reserveId: NVDA_RESERVE, pledge: "100000000", borrowUsdc: "20000000" });
  return r.status === 200 ? true : `status ${r.status}`;
});
if (local) await check("US visitors cannot build a loan for their own wallet", async () => {
  const codes = await Promise.all([
    postUS("/api/borrow", { user: STRANGER, reserveId: NVDA_RESERVE, pledge: "1", borrowUsdc: "1" }),
    postUS("/api/repay", { user: STRANGER, amount: "all" }),
    postUS("/api/withdraw", { user: STRANGER, reserveId: NVDA_RESERVE, amount: "all" }),
  ]).then((rs) => rs.map((r) => r.status));
  return codes.every((c) => c === 451) ? true : `got ${codes.join(", ")}`;
});
if (local) await check("US visitors are turned away from every agent route", async () => {
  const codes = await Promise.all([
    postUS("/api/agent/borrow", { wallet: HOLDER, stock: "NVDA", dollars: "10" }),
    postUS("/api/agent/repay", { wallet: HOLDER, dollars: "all" }),
    get(`/api/agent/position/${HOLDER}`, US),
  ]).then((rs) => rs.map((r) => r.status));
  return codes.every((c) => c === 451) ? true : `got ${codes.join(", ")}`;
});

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);

export {};
