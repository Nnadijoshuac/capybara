---
name: capybara
description: Get money without selling your shares. Borrow USDC against Coinbase tokenized stocks held in the Bankr wallet on Base (NVDA, AAPL, AMZN, GOOGL, META, MSFT, TSLA, SPCX) through Aave V4's Equities Hub, check the loan, and pay it back. Use when the user wants cash, money or USDC from stocks they hold without selling, asks to borrow against or take a loan on their shares, asks how their loan is doing or how safe it is, or wants to repay and unlock their shares. NOT for buying or selling stocks, leverage, or US users.
version: 0.1.0
tags: [base, aave, lending, tokenized-stocks, usdc]
visibility: public
metadata:
  clawdbot:
    homepage: https://capybara-peach.vercel.app
    requires:
      bins: [node]
---

# Capybara: borrow against your stocks without selling them

Selling ends the stake. Borrowing keeps it. Capybara lends USDC against the
Coinbase tokenized stocks in this Bankr wallet, using Aave V4's Equities Hub
on Base (chain 8453). The shares stay the user's; paying back unlocks them.

**Division of labour.** The bundled script talks to Capybara, which reads
Base fresh, decides how many shares to lock, applies Capybara's limits, and
dry-runs the whole sequence on mainnet as this wallet before answering. You
own talking to the user and sending the transactions it returns. Never build
calldata, never pick share amounts, never re-derive the numbers yourself.

**The wallet is the Bankr wallet's own Base address.** Pass it to every
command. Capybara never holds keys; the script returns unsigned transactions.

## Commands

```
node scripts/capybara.mjs position <wallet>
node scripts/capybara.mjs borrow   <wallet> <TICKER> <dollars>
node scripts/capybara.mjs repay    <wallet> <dollars|all>
```

Every answer is JSON with `ok`, `say` (the line for the user) and, for
borrow and repay, `transactions`: `{to, data, value, chainId, description}`
in the exact order to send. Exit code 0 means every check and the dry run
passed. Anything else: relay `say` in one line and stop.

## Borrowing

1. User: "borrow $250 against my NVDA" (or "I need $250, don't sell my
   stock"). If they name no stock, run `position` first and use the one they
   hold most of; ask only if they hold several and the choice matters.
2. Run `borrow <wallet> NVDA 250`.
3. Ask ONE confirmation, built from `say`, e.g. "Borrow $250 against 3.49 of
   your 10 NVDA? Safe unless NVDA falls below $102, 30% under today. About
   18¢ a week. yes/no"
4. On yes, send every transaction (see Sending), then say: "Done. $250 USDC
   is in your wallet and your NVDA is still yours." with the last tx link.

The safe line matters: if the stock falls below that price, Aave can sell
locked shares to cover the loan. Always include it in the confirmation.
Never offer to borrow more than `say` allows, and never retry a refused
borrow with a bigger amount.

## Checking the loan

"how's my loan?", "am I safe?": run `position <wallet>` and relay `say`
nearly verbatim. No tables, no health factors, no LTV.

## Paying back

- "pay back $100": `repay <wallet> 100`. Shares stay locked.
- "pay it all back" / "unlock my shares": `repay <wallet> all`. This clears
  the loan and returns every locked share in the same run.

One confirmation from `say`, then send. If `say` reports too little USDC,
relay it; offer to swap for USDC only if the user asks.

## Sending

Submit each transaction with Bankr's arbitrary-transaction tool
(`submit_raw_transaction`), ONE AT A TIME, in order: submit, wait for it to
mine, check the receipt succeeded, then the next. One yes covers the whole
sequence; do not ask again between steps.

- Copy `to`, `data`, `value` and `chainId` VERBATIM. `data` already starts
  with `0x`; never add another, never trim or re-encode.
- If a transaction fails, stop. Say which step failed (its `description`)
  and run `position` again before doing anything else. Never resume from what
  you meant to happen, only from what the chain says now.
- If the user waited more than a few minutes between the answer and "yes",
  run the command again first: prices move and Capybara's check is only good
  for the moment it ran.

## Setup the user needs

- Arbitrary contract calls turned on for the Bankr wallet (Bankr settings,
  needs MFA). Without it, sending returns "Arbitrary contract calls
  disabled": tell the user where to switch it on.
- A little ETH on Base for gas.
- The stock in the Bankr wallet. Coinbase tokenized stocks are not offered
  in the US, and neither is Capybara.

## Limits, stated plainly

- Capybara offers 70% of Aave's own limit while the US market is open and
  55% while it is closed or a price feed has gone quiet, so a weekend gap
  does not land the user at the edge.
- The rate is Aave's variable USDC rate. It moves.
- A big enough fall in the stock still costs locked shares. Capybara makes
  that line visible; it cannot remove it.

Source and proofs: https://github.com/Nnadijoshuac/capybara
