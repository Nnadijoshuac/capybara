"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import type { Address } from "viem";
import { api } from "@/lib/client";
import { BorrowCard } from "./BorrowCard";
import { LoanCard } from "./LoanCard";

export function Dashboard({ user, canSign, onLeave, leaveLabel }: { user: Address; canSign: boolean; onLeave: () => void; leaveLabel: string }) {
  const queries = useQueryClient();
  const account = useQuery({ queryKey: ["account", user], queryFn: () => api.account(user), refetchInterval: 30_000 });
  const market = useQuery({ queryKey: ["market"], queryFn: api.market, refetchInterval: 30_000 });
  const refresh = () => queries.invalidateQueries();

  const a = account.data;
  const m = market.data;
  const hasStock = a?.holdings.some((h) => h.inWallet > 0n || h.pledged > 0n);

  return (
    <main className="mx-auto max-w-md px-6 pb-24 pt-10">
      <div className="flex items-center justify-between text-[13px] text-[var(--color-muted)]">
        <span>
          {canSign ? "Your wallet" : "Preview, a real holder"} · <span className="tabular">{user.slice(0, 6)}…{user.slice(-4)}</span>
        </span>
        <button onClick={onLeave} className="hover:text-[var(--color-ink)]">
          {leaveLabel}
        </button>
      </div>

      {(account.isPending || market.isPending) && <p className="mt-16 text-center text-[15px] text-[var(--color-muted)]">Reading Base…</p>}
      {(account.error || market.error) && (
        <p className="mt-16 text-center text-[15px] text-[var(--color-danger)]">Could not read Base just now. It retries every 30 seconds.</p>
      )}

      {a && m && (
        <>
          {a.session === "closed" && (
            <p className="mt-6 rounded-[var(--radius-control)] bg-[var(--color-surface)] px-4 py-3 text-[14px] text-[var(--color-muted)]">
              Stock prices are paused until the market reopens, so we lend a little less for now.
            </p>
          )}

          {(a.debtUsdc > 0n || a.holdings.some((h) => h.pledged > 0n)) && <LoanCard user={user} account={a} market={m} canSign={canSign} onDone={refresh} />}

          {hasStock ? (
            <BorrowCard user={user} account={a} market={m} canSign={canSign} onDone={refresh} />
          ) : (
            <div className="mt-16 text-center">
              <Image src="/poses/story-2-problem.png" alt="A capybara with an empty wallet" width={130} height={130} className="mx-auto" />
              <h2 className="mt-5 text-[20px] font-semibold tracking-[-0.02em]">No tokenized stocks in this wallet</h2>
              <p className="mt-2 text-[15px] text-[var(--color-muted)]">
                Capybara lends against Coinbase&apos;s tokenized shares on Base, like NVDA or AAPL.
              </p>
              <a href="https://www.coinbase.com/tokenize" className="mt-5 inline-block text-[14px] text-[var(--color-accent)] underline-offset-4 hover:underline">
                Where to get them
              </a>
            </div>
          )}
        </>
      )}
    </main>
  );
}
