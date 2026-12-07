<div align="center">

<img src="apps/web/public/capybara-logo.png" alt="Capybara" width="96" />

# Capybara

**Get money without selling your shares.**

Selling loses you the shares. Borrowing against them on Base doesn't: one tap, in plain language.

[Watch the demo](https://x.com/NnadiJoshuaC/status/2129065168512614872) · [Live site](https://capybara-peach.vercel.app) · [Open the app](https://capybara-peach.vercel.app/app) · [What works today](#what-works-today) · [Run locally](#run-locally) · [Base Stocks Maxxing](https://www.base.org/stocksmaxxing)

<a href="https://x.com/NnadiJoshuaC/status/2129065168512614872"><img src="docs/demo-video.jpg" alt="Watch the 2-minute Capybara demo on X" width="720" /></a>

**Demo video:** https://x.com/NnadiJoshuaC/status/2129065168512614872

<sub>BASE · AAVE V4 EQUITIES HUB · COINBASE TOKENIZED STOCKS · CHAINLINK · VIEM · NEXT.JS</sub>

<sub>The site runs on Base mainnet. Every number below was measured against live mainnet state, but no loan has been signed and sent yet: loans are proven with `eth_simulateV1` on the latest block.</sub>

</div>

---

### A week-long loan against one Nvidia share costs five cents

| | |
| --- | --- |
| Pledged | 1 NVDAc at $153.84 |
| Borrowed | 75.382929 USDC, the full amount Capybara offers |
| Owed a week later | 75.433920 USDC |
| Cost of the week | **0.050991 USDC** (3.53% a year, Aave's live rate) |
| Stock returned | all of it, to the last unit |
| Gas, borrow batch | 489,757 (approve 45,570 · supply 141,942 · collateral 59,604 · borrow 242,641) |

<sub>`pnpm roundtrip`, Base block 65,124,140, 2 Dec 2026. A real wallet that holds NVDAc today runs the exact batch the app asks a user to sign; the second block is simulated seven days later so interest really accrues.</sub>

> **Aave already lends against tokenized stocks on Base. Capybara makes it usable by someone who has never heard of a health factor.**
>
> Coinbase's tokenized shares have been collateral on Aave V4 since September. Using them means understanding hubs, spokes, collateral factors and a price feed that stops on weekends. Capybara asks one question, how much do you need, and answers in dollars and dates.

| What has been observed | Where the boundary is |
| --- | --- |
| Borrowing against a real NVDAc holding works on today's mainnet state, and Aave's health factor matches Capybara's to 0.0003 | Simulated, not sent. No signature from a real user yet |
| A full loan round trip returns every unit of stock and costs only interest | The app has only been exercised in preview, on a real holder's wallet, read-only |
| The live app checks and dry-runs a borrow as the user's wallet on mainnet before asking for a signature | Signing has been built for Base Account and browser wallets but not yet used for real |
| Policy refuses unsafe borrows and unsafe withdrawals (39 unit tests) | Offer fractions (70% / 55% of Aave's limit) are our judgement, not a risk model |
| US visitors can look but not borrow: they see the site and the read-only preview, and every route that builds a loan for their own wallet, plus every agent route, answers HTTP 451. The country cannot be faked with a header | Country comes from the visitor's IP; a VPN gets around it |

<details>
<summary><b>Contents</b></summary>

1. [The gap](#the-gap): someone with $500 of Nvidia who needs $150 this week
2. [The promise](#the-promise): one sentence, and what follows from it
3. [The app](#the-app): one screen, and a preview anyone can try
4. [Architecture](#architecture): what runs where, and where the truth lives
5. [The life of a loan](#the-life-of-a-loan): pledge, borrow, repay, take back
6. [Weekends](#weekends): why the offer shrinks on Friday night
7. [Risk](#risk): what Capybara will and will not lend
8. [Engineering decisions](#engineering-decisions): what broke and how it was fixed
9. [Repository map](#repository-map)
10. [Run locally](#run-locally)
11. [What works today](#what-works-today)

</details>

## The gap

You own $500 of Nvidia. Rent is short by $150 this week. Your choices today are to sell, which ends your position and may be taxable, or to borrow on a card at 25%.

A private bank would lend against the shares, if you had six figures with them. On Base the same thing already exists for anyone: Coinbase issues tokenized shares backed one to one by real stock, and Aave's Equities Hub lends USDC against them at about 3.5% a year. Using it means opening Aave, finding the right hub and spoke, supplying, enabling collateral, reading a health factor, and knowing that the price feed holds still from Friday night to Sunday night and then jumps.

## The promise

**Get dollars from your shares without losing them, and always know the price that would cost you them.**

- You see one number to borrow, not a limit you can walk into.
- You see the price at which you would be liquidated, per stock, in dollars.
- The offer is smaller when the market is closed, and the screen says why.

## The app

[capybara-peach.vercel.app/app](https://capybara-peach.vercel.app/app) is one screen.

| Part | What it shows |
| --- | --- |
| Connect | Base Account (a passkey wallet that signs a whole batch at once) or any browser wallet |
| Borrow dollars | Pick a stock, type an amount. Live: how much is available, "Safe unless NVDA falls below $105.04 (−30%)", about how much a week it costs, and how many shares it locks |
| Your loan | What is owed and its weekly cost, the safe price for each pledged stock, Pay back everything, Take my shares back |

A loan locks only the shares it needs. $100 against a wallet holding 9,625 NVDA locks 1.36 of them, rounded up to a hundredth of a share; the rest stay free. Max uses everything.

**No tokenized stocks? See it with a real holder.** The app has a read-only preview on a wallet that holds NVDAc on Base today. Typing an amount and pressing "Check it on Base" runs the same server check and dry run a real borrow goes through, and answers "Checked against Base mainnet just now: this loan would go through." Nothing can be signed in preview.

## Bankr

People who keep their stocks in a [Bankr](https://bankr.bot) wallet can borrow by saying so. Capybara ships a Bankr skill in [`skills/capybara`](skills/capybara). Install it by telling Bankr:

```text
install the capybara skill from https://github.com/Nnadijoshuac/capybara/tree/main/skills/capybara
```

```text
You:   I need $250 but I don't want to sell my NVDA
Bankr: Borrow $250 against 3.49 of your NVDA? Safe unless NVDA falls below $102,
       30% under today. About 18¢ a week. yes/no
You:   yes
Bankr: Done. $250 is in your wallet and your NVDA is still yours.
```

The split of work is strict. The skill's script asks Capybara; Capybara reads Base fresh, picks the fewest shares to lock, applies the same limits as the app and dry-runs the whole sequence on mainnet as the Bankr wallet. It returns unsigned transactions in order, each with a line saying what it does. Bankr's own wallet sends them one at a time. Capybara never holds a key, and the model never builds calldata.

| Endpoint | Ask | Answer |
| --- | --- | --- |
| `POST /api/agent/borrow` | `{ wallet, stock: "NVDA", dollars: "250" }` | a sentence with the safe line and weekly cost, and the transactions |
| `GET /api/agent/position/:wallet` | | what is owed, the safe line, the cost, what is still on offer |
| `POST /api/agent/repay` | `{ wallet, dollars: "100" \| "all" }` | "all" clears the loan and unlocks every share in the same run |

The numbers above are from a dry run for a real Nvidia holder on 3 December 2026. Bankr's wallet needs arbitrary contract calls switched on (it asks for MFA) and a little ETH for gas.

## Architecture

| Surface | What it does |
| --- | --- |
| `packages/core` | All chain logic: reading the market and a wallet, the borrowing policy, the transactions, the dry run |
| `apps/web` | Next.js: the landing page, the app, and the API the app and agents call |
| `skills/capybara` | The Bankr skill: instructions for the agent and a script that calls the API |
| `packages/scripts` | `probe`, `simulate`, `roundtrip`: proofs against mainnet state |

Truth lives on chain. Capybara holds no funds, no keys and no database. It reads Aave and the stock tokens, decides what is sensible to offer, and returns a batch for the user's own wallet to sign.

```mermaid
flowchart LR
  U[User wallet] -- signs one batch --> S[Aave V4 MAG7 spoke]
  S --> H[Equities Hub, USDC]
  S --> O[Chainlink NAV feeds]
  A[Capybara API] -- reads --> S
  A -- reads --> T[Coinbase stock tokens]
  A -- dry run as user --> S
  A -- batch to sign --> U
```

## The life of a loan

| Step | Calls | Gas (measured) |
| --- | --- | --- |
| Pledge | `approve` stock to the spoke, `supply`, `setUsingAsCollateral` | 45,570 + 141,942 + 59,604 |
| Borrow | `borrow` USDC from the Equities Hub | 242,641 |
| Repay | `approve` USDC, `repay` (an oversized amount is capped by Aave at what is owed) | |
| Take back | `withdraw` (capped by Aave at what is supplied) | |

Pledge and borrow are one batch. A smart wallet (Base Account) runs it atomically: everything happens or nothing does.

Before any batch is returned for signing, the API runs it as the user's wallet on the latest block. A paused reserve, a frozen token or a moved price shows up as a reason on screen, not a failed transaction.

## Weekends

Coinbase's stock prices reach Aave through Chainlink feeds that publish from Sunday 20:00 to Friday 20:00 New York time. Outside that window the price holds still, so a position cannot be liquidated by a weekend move, but the first price after the reopen lands in one step. A position that was fine on Friday can be under water at the Monday open.

Capybara treats that window, and any feed silent for more than 26 hours (holidays, stock splits), as closed, and offers less:

| Session | Capybara offers | Room before liquidation |
| --- | --- | --- |
| Open | 70% of Aave's limit | the basket can fall about 30% |
| Closed | 55% of Aave's limit | the basket can fall about 45% |

## Risk

Aave V4 has no gap between "most you can borrow" and "liquidated": the collateral factor is both. Borrowing Aave's maximum means being liquidated by the next tick down. That is why Capybara never offers it.

Live collateral factors on the MAG7 spoke: AAPL 78%, MSFT 79%, GOOGL 76%, AMZN 73%, NVDA 70%, META 65%, TSLA 65%, SPCX 55%.

Rules, all in `packages/core/src/policy.ts`:

- Borrowing is refused above the session's offer ceiling, with the maximum returned instead.
- Taking stock back is limited to what keeps the loan under the ceiling.
- Prices come from Aave's own oracle, so Capybara and Aave never disagree about value.

Risks inherited, not removed: the stock can fall; the USDC rate is variable (0% base, up to 24% when the pool is full); Coinbase can pause a token during corporate actions and Aave pauses the reserve with it; the issuer can block addresses.

## Engineering decisions

<details>
<summary><b>1. No local fork; proofs run on mainnet with eth_simulateV1</b></summary>

Coinbase's stock tokens are B20 precompiles: native to Base, with no bytecode to fork. Running them locally needs Foundry 1.9 or newer; the npm build is 1.7.1. Instead every proof uses `eth_simulateV1` on the latest real block, which runs the real precompiles, the real oracle and the real Aave contracts, and can move the clock forward a week for interest.
</details>

<details>
<summary><b>2. Aave rounds debt up by one unit at borrow time</b></summary>

The first round trip failed its own check: net cost 0.050992, interest 0.050991. Borrowing 75.382929 USDC records a debt of 75.382930. The cost of a loan is what you repay minus what you received, not the growth of the debt, and the script now checks exactly that.
</details>

<details>
<summary><b>3. 429 Too Many Requests on a free RPC</b></summary>

A full market read is about sixty contract reads. Alchemy's free tier answered "Your app has exceeded its compute units per second capacity". Reads made in the same tick are now folded into one Multicall3 call, and Base's public RPC takes over if the keyed one still refuses.
</details>

<details>
<summary><b>4. The collateral factor is also the liquidation line</b></summary>

In Aave V3 the borrow limit sat below the liquidation threshold. In V4 they are one number. A screen that shows "you can borrow up to $X" using Aave's number would be showing the liquidation point. Capybara shows its own, smaller offer and puts Aave's number only where it belongs: as the price that would cost you the stock.
</details>

<details>
<summary><b>5. A wallet SDK that would not build</b></summary>

Adding Base Account broke `/app` with `Module not found: Can't resolve '@x402/core/client'`. The Base Account SDK depends on Coinbase's CDP SDK, which lazily imports x402 payment packages declared as optional peers. Next bundled the SDK's Node build for server rendering and went looking for them. The wallet part of the app now renders in the browser only, and the fifteen x402 entry points resolve to an empty module that would fail loudly if anything ever called it.
</details>

<details>
<summary><b>6. The first app locked every share for a $100 loan</b></summary>

The first borrow screen pledged everything the wallet held of the chosen stock. In preview that meant 9,762 NVDA behind a $100 loan, and the safe line read "$0.01 (−100%)": true, and useless. The screen now works out the fewest shares that cover the amount under the offer, rounded up to a hundredth of a share. The same $100 locks 1.36 shares and the safe line reads $105.04 (−30%).
</details>

<details>
<summary><b>7. The US block cannot be tested from outside the US, which is the point</b></summary>

`pnpm smoke` fakes an American visitor by sending `x-vercel-ip-country: US`. Locally the pages, the market and the preview answer 200, and a loan for any other wallet or any agent route answers 451. Against the deployment it returned 200, because Vercel sets that header itself from the real IP and drops the one sent. So the check runs locally and is skipped against a deployment, and nobody can get past the block by sending a header.
</details>

## Repository map

| Package | Lines | What it is |
| --- | --- | --- |
| `packages/core` | 935 | All chain logic and every lending decision, with its tests |
| `apps/web` | 1782 | The landing page, the app and the API |
| `packages/scripts` | 362 |
| `skills/capybara` | 152 | The Bankr skill | Proofs against mainnet state, and the smoke test |

```text
packages/core/src
  addresses.ts   Aave V4 Base addresses (from aave.com/docs, checked on chain)
  abi.ts         the parts of Aave's interfaces we call, from aave/aave-v4
  market.ts      every reserve on the spoke: stock, limit, price, price age, USDC left, rate
  position.ts    one wallet: stock held and pledged, debt, USDC
  policy.ts      every lending decision (tests in policy.test.ts)
  session.ts     is the stock market open, from the feeds' point of view
  quote.ts       a position as four plain answers
  actions.ts     the batches behind each button
  simulate.ts    dry run as the user's wallet
apps/web/src
  app/page.tsx              the landing page
  app/app/page.tsx          the app
  app/api/*                 market, account, borrow, repay, withdraw
  app/api/agent/*           borrow, position, repay in plain words, for Bankr
  components/landing/*      hero riverbank (layered, parallax), sections, story poses
  components/app/*          connect, dashboard, borrow dollars, your loan, batch signing
  lib/                      server reads, the shared borrow check, API client, formatting
  proxy.ts                  lets US visitors look, never borrow
packages/scripts/src
  probe.ts  simulate-borrow.ts  simulate-roundtrip.ts  smoke.ts
skills/capybara
  SKILL.md  catalog.json  scripts/capybara.mjs
brand/
  the capybara (logo, story poses, hero layers) and the colours taken from it
```

## Run locally

1. Node 22+ and pnpm 11.
2. `pnpm install`
3. Copy `.env.example` to `.env.local`. The public Base RPC works for the probe; a free Alchemy key with Base enabled is better for everything else.
4. `pnpm probe` prints the live market.
5. `pnpm simulate` and `pnpm roundtrip` prove a loan on mainnet state.
6. `pnpm --filter @capybara/web dev` starts the API on port 3100.
7. `pnpm test` runs the policy tests.
8. With the site running, `pnpm smoke` checks every page and API route, including the refusals and the US block.

```bash
BASE_RPC_URL=https://base-mainnet.g.alchemy.com/v2/<key>
```

| Symptom | Cause | Fix |
| --- | --- | --- |
| `request limit reached` | public RPC throttling `eth_getLogs` | use a keyed RPC |
| `BASE_MAINNET is not enabled for this app` | Alchemy app without Base | enable Base Mainnet in the app's networks |
| `holds no NVDAc` from the scripts | the sample holder sold | pass another holder: `pnpm simulate 0x... NVDAc` |

## What works today

**Observed on Base mainnet state (simulated, not sent)**
- Pledge and borrow against a real NVDAc holding; Aave's health factor 1.58763 against Capybara's 1.5873.
- A full loan: borrow, a week of interest, repay, take every unit back. Cost 0.050991 USDC.
- The live site at [capybara-peach.vercel.app](https://capybara-peach.vercel.app) passes `pnpm smoke`: every page and API route, a sensible borrow approved and dry-run as a real holder's wallet, a greedy one refused with the true maximum, bad input rejected.
- The app's preview checks a borrow on a real holder's wallet against mainnet and reports whether it would go through.
- The Bankr skill's script against the agent endpoints: a $250 borrow for a real holder comes back as four checked transactions; a greedy one, a stock the wallet lacks and an unknown ticker are each refused in words.

**Built, not yet observed end to end**
- Signing a batch with Base Account in one approval, and step by step with a browser wallet.
- Repay and withdraw on a wallet that actually has a loan.
- The Bankr skill inside Bankr itself, sending from a real Bankr wallet.

**Deliberately absent**
- No custody, no keys, no database, no contract of our own.
- No US borrowers. US visitors can read the site and run the preview, which only ever builds loans for one public holder's wallet. Building a loan for any other wallet, and every agent endpoint, gets HTTP 451.

**Open work**
- One real signed loan from a wallet outside the US, with its transaction hash here.

<div align="center">

<sub>Sell, and they're gone. Borrow, and they're still yours.</sub>

<sub>Built for [Base Stocks Maxxing Season ↗](https://www.base.org/stocksmaxxing)</sub>

</div>
