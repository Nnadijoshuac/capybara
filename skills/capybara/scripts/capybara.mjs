#!/usr/bin/env node
// Talks to Capybara for the Bankr agent. Plain node 18+, no dependencies.
//
//   node capybara.mjs position <wallet>
//   node capybara.mjs borrow   <wallet> <TICKER> <dollars>
//   node capybara.mjs repay    <wallet> <dollars|all>
//
// Prints Capybara's JSON as it came back: `say` is the line for the user, `transactions` are
// unsigned {to, data, value, chainId} objects in the order they must be sent. Exit code 0 means
// the plan passed every check and a mainnet dry run; anything else means stop and relay `say`.

const BASE = (process.env.CAPYBARA_URL || "https://capybara-peach.vercel.app").replace(/\/$/, "");
const [cmd, wallet, a, b] = process.argv.slice(2);

const usage = "usage: capybara.mjs position <wallet> | borrow <wallet> <TICKER> <dollars> | repay <wallet> <dollars|all>";
if (!cmd || !/^0x[0-9a-fA-F]{40}$/.test(wallet ?? "")) fail(usage);

let res;
try {
  if (cmd === "position") {
    res = await fetch(`${BASE}/api/agent/position/${wallet}`);
  } else if (cmd === "borrow" && a && b) {
    res = await post("/api/agent/borrow", { wallet, stock: a, dollars: b.replace(/[$,]/g, "") });
  } else if (cmd === "repay" && a) {
    res = await post("/api/agent/repay", { wallet, dollars: a === "all" ? "all" : a.replace(/[$,]/g, "") });
  } else {
    fail(usage);
  }
} catch (e) {
  fail(`could not reach Capybara at ${BASE}: ${e.message}`);
}

const body = await res.json().catch(() => ({ ok: false, say: `Capybara answered ${res.status} with no JSON` }));
if (!body.say && body.error) body.say = body.error;
console.log(JSON.stringify(body, null, 2));
process.exit(res.ok && body.ok ? 0 : 1);

function post(path, json) {
  return fetch(`${BASE}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(json) });
}

function fail(say) {
  console.log(JSON.stringify({ ok: false, say }, null, 2));
  process.exit(2);
}
