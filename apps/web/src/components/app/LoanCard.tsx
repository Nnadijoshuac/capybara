"use client";

import { quote } from "@capybara/core";
import { useState } from "react";
import type { Address } from "viem";
import { api, ApiError, type Account, type Market } from "@/lib/client";
import { cost, pct, shares, ticker, usd, usdc } from "@/lib/format";
import { positionOf } from "@/lib/position";
import { useSignBatch } from "./useSignBatch";

type Props = { user: Address; account: Account; market: Market; canSign: boolean; onDone: () => void };

// What you owe and what you have pledged, in plain words, with the two ways out: pay back, and take
// shares back. Taking shares back is offered only as far as the loan stays under the safe line.
export function LoanCard({ user, account, market, canSign, onDone }: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { state, sign, reset } = useSignBatch();

  const position = positionOf(account, market);
  const q = quote(position, account.session, market.rateRay);
  const pledged = account.holdings.filter((h) => h.pledged > 0n);
  const owes = account.debtUsdc > 0n;

  async function run(action: () => ReturnType<typeof api.repay>, success: string) {
    setBusy(true);
    setMessage(null);
    reset();
    try {
      const r = await action();
      if (!r.ok) {
        setMessage(
          r.reason === "not-enough-usdc"
            ? `You need ${usdc(r.neededUsdc ?? 0n)} in your wallet to clear the loan, including a little for interest.`
            : r.reason === "keeps-loan-safe"
              ? "Taking that many back would put the loan at risk. Pay some back first."
              : (r.message ?? "Base said no."),
        );
        return;
      }
      if (!canSign) {
        setMessage("Checked against Base mainnet just now: this would go through. In preview nothing is signed.");
        return;
      }
      if (await sign(r.calls)) {
        setMessage(success);
        onDone();
      }
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Could not reach Base. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const working = busy || state.step === "signing" || state.step === "confirming";

  return (
    <section className="mt-8 rounded-[var(--radius-card)] border border-[var(--color-line)] p-5">
      <h2 className="text-[13px] font-medium text-[var(--color-accent)]">Your loan</h2>
      {owes ? (
        <p className="tabular mt-2 text-[36px] font-semibold tracking-[-0.03em]">{usdc(account.debtUsdc)}</p>
      ) : (
        <p className="mt-2 text-[17px] font-medium">Nothing owed</p>
      )}
      {owes && <p className="text-[14px] text-[var(--color-muted)]">owed, about {cost(q.weeklyCost)} a week</p>}

      <ul className="mt-5 space-y-2 text-[15px]">
        {pledged.map((h) => {
          const line = q.stocks.find((s) => s.symbol === h.symbol);
          return (
            <li key={h.reserveId} className="flex justify-between gap-4">
              <span className="text-[var(--color-muted)]">
                {shares(h.pledged, h.decimals)} {ticker(h.symbol)} pledged
              </span>
              <span className="tabular text-right">
                {owes && line?.liquidationPrice ? `safe above ${usd(line.liquidationPrice)} (−${pct(line.dropToLiquidationBps ?? 0n)})` : "safe"}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 flex flex-col gap-2">
        {owes && (
          <button
            disabled={working}
            onClick={() => run(() => api.repay({ user, amount: "all" }), "Paid back. You owe nothing now.")}
            className="rounded-[var(--radius-control)] bg-[var(--color-ink)] px-5 py-3 text-[15px] font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            Pay back everything
          </button>
        )}
        {pledged.map((h) =>
          h.maxWithdraw > 0n ? (
            <button
              key={h.reserveId}
              disabled={working}
              onClick={() =>
                run(
                  () => api.withdraw({ user, reserveId: h.reserveId, amount: h.maxWithdraw === h.pledged ? "all" : h.maxWithdraw }),
                  `Your ${ticker(h.symbol)} shares are back in your wallet.`,
                )
              }
              className="rounded-[var(--radius-control)] bg-[var(--color-surface)] px-5 py-3 text-[15px] font-medium text-[var(--color-ink)] hover:bg-[var(--color-line)] disabled:opacity-40"
            >
              {h.maxWithdraw === h.pledged
                ? `Take my ${ticker(h.symbol)} shares back`
                : `Take back ${shares(h.maxWithdraw, h.decimals)} ${ticker(h.symbol)}`}
            </button>
          ) : null,
        )}
      </div>

      {working && <p className="mt-3 text-[14px] text-[var(--color-muted)]">{state.step === "confirming" ? "Confirming on Base…" : "Checking with Base…"}</p>}
      {message && <p className="mt-3 text-[14px] text-[var(--color-muted)]">{message}</p>}
      {state.step === "failed" && <p className="mt-3 text-[14px] text-[var(--color-danger)]">{state.message}</p>}
    </section>
  );
}
