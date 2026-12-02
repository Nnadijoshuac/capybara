"use client";

import type { Address } from "viem";

// Filled in next: the stocks, the loan and the borrow form.
export function Dashboard({ user, onLeave, leaveLabel }: { user: Address; canSign: boolean; onLeave: () => void; leaveLabel: string }) {
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <p className="text-[13px] text-[var(--color-muted)]">{user}</p>
      <button onClick={onLeave} className="mt-2 text-[13px] text-[var(--color-accent)]">
        {leaveLabel}
      </button>
    </main>
  );
}
