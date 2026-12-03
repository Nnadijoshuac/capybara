"use client";

import Image from "next/image";
import { useState } from "react";
import type { Address } from "viem";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { Dashboard } from "./Dashboard";

// A wallet on Base that really holds NVDAc today. Preview shows the whole flow on its real state,
// read-only: borrows are checked and dry-run on mainnet, but nothing can be signed.
export const PREVIEW_HOLDER = "0xF668e21993f0ACd7ab00BB1cFbAeD0df28A3C8EC" as Address;

export function AppShell() {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const [preview, setPreview] = useState(false);

  if (isConnected && address) return <Dashboard user={address} canSign onLeave={() => disconnect()} leaveLabel="Disconnect" />;
  if (preview) return <Dashboard user={PREVIEW_HOLDER} canSign={false} onLeave={() => setPreview(false)} leaveLabel="Leave preview" />;
  return <Connect onPreview={() => setPreview(true)} />;
}

function Connect({ onPreview }: { onPreview: () => void }) {
  const { connectors, connect, isPending, error } = useConnect();
  const baseAccount = connectors.find((c) => c.id === "baseAccount");
  const browser = connectors.find((c) => c.id === "injected");

  return (
    <main className="mx-auto flex min-h-[calc(100svh-61px)] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <Image src="/poses/story-1-hero.png" alt="A capybara hugging its share" width={150} height={150} priority />
      <h1 className="mt-6 text-[28px] font-semibold leading-tight tracking-[-0.03em]">Connect your wallet</h1>
      <p className="mt-2 text-[15px] text-[var(--color-muted)]">We read the stocks you hold on Base. Nothing moves until you sign.</p>

      <div className="mt-8 flex w-full flex-col gap-3">
        {baseAccount && (
          <button
            onClick={() => connect({ connector: baseAccount })}
            disabled={isPending}
            className="rounded-[var(--radius-control)] bg-[var(--color-ink)] px-6 py-3.5 text-[15px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? "Opening your wallet…" : "Connect wallet"}
          </button>
        )}
        {browser && (
          <button onClick={() => connect({ connector: browser })} disabled={isPending} className="py-2 text-[14px] text-[var(--color-muted)] hover:text-[var(--color-ink)]">
            Use a browser wallet
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-[13px] text-[var(--color-danger)]">{error.message.split("\n")[0]}</p>}

      <button onClick={onPreview} className="mt-10 text-[14px] text-[var(--color-accent)] underline-offset-4 hover:underline">
        No tokenized stocks? See it with a real holder
      </button>
      <a href="/#bankr" className="mt-3 text-[14px] text-[var(--color-muted)] underline-offset-4 hover:text-[var(--color-ink)] hover:underline">
        Shares in Bankr? Ask Bankr instead
      </a>
    </main>
  );
}
