"use client";

import { availableToBorrow, quoteAfterBorrow, usdcToUsd, usdToUsdc } from "@capybara/core";
import { useMemo, useState } from "react";
import type { Address } from "viem";
import { api, ApiError, type Account, type Market } from "@/lib/client";
import { cost, parseDollars, pct, shares, ticker, usd, usdc } from "@/lib/format";
import { positionOf } from "@/lib/position";
import { useSignBatch } from "./useSignBatch";

type Props = { user: Address; account: Account; market: Market; canSign: boolean; onDone: () => void };

export function BorrowCard({ user, account, market, canSign, onDone }: Props) {
  const stocks = account.holdings.filter((h) => h.inWallet > 0n || h.pledged > 0n);
  const [reserveId, setReserveId] = useState(stocks[0]!.reserveId);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { state, sign, reset } = useSignBatch();

  const held = stocks.find((h) => h.reserveId === reserveId) ?? stocks[0]!;
  // Everything in the wallet of the chosen stock is pledged. It stays yours; it secures the loan.
  const pledge = held.inWallet;
  const after = useMemo(
    () => positionOf(account, market, { reserveId: held.reserveId, amount: pledge }),
    [account, market, held.reserveId, pledge],
  );
  const maxUsdc = usdToUsdc(availableToBorrow(after, account.session));
  const amount = parseDollars(input) ?? 0n;
  const tooMuch = amount > maxUsdc;
  const q = quoteAfterBorrow(after, usdcToUsd(amount), account.session, market.rateRay);
  const line = q.stocks.find((s) => s.symbol === held.symbol);
  const totalShares = held.inWallet + (held.isCollateral ? held.pledged : 0n);
  const working = busy || state.step === "signing" || state.step === "confirming";

  async function go() {
    setBusy(true);
    setResult(null);
    reset();
    try {
      const r = await api.borrow({ user, reserveId: held.reserveId, pledge, borrowUsdc: amount });
      if (!r.ok) {
        setResult(
          r.reason === "over-offer"
            ? `The most you can get right now is ${usd(r.maxBorrowUsd ?? 0n)}.`
            : (r.message ?? "Base said no. Try a smaller amount."),
        );
        return;
      }
      if (!canSign) {
        setResult("Checked against Base mainnet just now: this loan would go through. In preview nothing is signed.");
        return;
      }
      if (await sign(r.calls)) {
        setInput("");
        onDone();
      }
    } catch (e) {
      setResult(e instanceof ApiError ? e.message : "Could not reach Base. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const label = working
    ? state.step === "confirming"
      ? "Confirming on Base…"
      : "Checking with Base…"
    : canSign
      ? `Get ${amount > 0n ? usdc(amount) : "cash"}`
      : "Check it on Base";

  return (
    <section className="mt-8">
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Get cash</h2>

      <div className="mt-5 flex flex-wrap gap-2">
        {stocks.map((h) => (
          <button
            key={h.reserveId}
            onClick={() => setReserveId(h.reserveId)}
            className={`rounded-full px-4 py-2 text-[14px] ${
              h.reserveId === held.reserveId ? "bg-[var(--color-ink)] text-white" : "bg-[var(--color-surface)] text-[var(--color-ink)]"
            }`}
          >
            {ticker(h.symbol)}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[14px] text-[var(--color-muted)]">
        You have {shares(totalShares, held.decimals)} {ticker(held.symbol)} shares. Up to{" "}
        <span className="tabular text-[var(--color-ink)]">{usdc(maxUsdc)}</span> available.
      </p>

      <label className="mt-6 block">
        <span className="sr-only">Amount in dollars</span>
        <div className="flex items-baseline gap-1 border-b border-[var(--color-line)] pb-2">
          <span className="text-[40px] font-semibold text-[var(--color-muted)]">$</span>
          <input
            inputMode="decimal"
            placeholder="0"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="tabular w-full bg-transparent text-[44px] font-semibold tracking-[-0.03em] outline-none"
          />
        </div>
      </label>
      <div className="mt-3 flex gap-2">
        {[25, 50, 100].map((p) => (
          <button
            key={p}
            onClick={() => setInput((Number((maxUsdc * BigInt(p)) / 100n) / 1e6).toFixed(2))}
            className="rounded-full bg-[var(--color-surface)] px-3 py-1.5 text-[13px] text-[var(--color-muted)] hover:text-[var(--color-ink)]"
          >
            {p === 100 ? "Max" : `${p}%`}
          </button>
        ))}
      </div>

      {amount > 0n && !tooMuch && line && (
        <dl className="mt-6 space-y-3 text-[15px]">
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--color-muted)]">Safe unless {ticker(held.symbol)} falls below</dt>
            <dd className="tabular text-right font-medium">
              {line.liquidationPrice ? `${usd(line.liquidationPrice)} (−${pct(line.dropToLiquidationBps ?? 0n)})` : "any price"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--color-muted)]">Costs about</dt>
            <dd className="tabular font-medium">{cost(q.weeklyCost)} a week</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--color-muted)]">Your shares</dt>
            <dd className="font-medium">stay yours</dd>
          </div>
        </dl>
      )}
      {tooMuch && (
        <p className="mt-4 text-[14px] text-[var(--color-caution)]">That is more than you can get right now. The most is {usdc(maxUsdc)}.</p>
      )}

      <button
        onClick={go}
        disabled={amount === 0n || tooMuch || working}
        className="mt-8 w-full rounded-[var(--radius-control)] bg-[var(--color-ink)] px-6 py-4 text-[15px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        {label}
      </button>

      {result && <p className="mt-4 text-[14px] text-[var(--color-muted)]">{result}</p>}
      {state.step === "done" && (
        <p className="mt-4 text-[14px] text-[var(--color-positive)]">Done. The dollars are in your wallet and your shares are still yours.</p>
      )}
      {state.step === "failed" && <p className="mt-4 text-[14px] text-[var(--color-danger)]">{state.message}</p>}
    </section>
  );
}
