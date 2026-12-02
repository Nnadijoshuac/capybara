"use client";

import { useState } from "react";
import { useConfig } from "wagmi";
import { getCapabilities, sendCalls, sendTransaction, waitForCallsStatus, waitForTransactionReceipt } from "wagmi/actions";
import { base } from "wagmi/chains";
import type { Hex } from "viem";
import type { Call } from "@/lib/client";

export type SignState =
  | { step: "idle" }
  | { step: "signing" }
  | { step: "confirming"; done: number; total: number }
  | { step: "done"; hashes: Hex[] }
  | { step: "failed"; message: string };

// Sends the batch the API returned. A wallet that understands EIP-5792 (Base Account, Coinbase
// Smart Wallet) gets it as one atomic request: one approval, and every step lands or none does.
// Other wallets get the steps one at a time, each waiting for the last to confirm.
export function useSignBatch() {
  const config = useConfig();
  const [state, setState] = useState<SignState>({ step: "idle" });

  async function sign(calls: Call[]): Promise<boolean> {
    setState({ step: "signing" });
    try {
      const caps = await getCapabilities(config).catch(() => null);
      const atomic = caps?.[base.id]?.atomic?.status;
      if (atomic === "supported" || atomic === "ready") {
        const { id } = await sendCalls(config, { calls, chainId: base.id, forceAtomic: true });
        setState({ step: "confirming", done: 0, total: 1 });
        const status = await waitForCallsStatus(config, { id });
        if (status.status !== "success") throw new Error("the batch did not go through; nothing was changed");
        setState({ step: "done", hashes: (status.receipts ?? []).map((r) => r.transactionHash) });
        return true;
      }
      const hashes: Hex[] = [];
      for (const [i, c] of calls.entries()) {
        setState({ step: "confirming", done: i, total: calls.length });
        const hash = await sendTransaction(config, { to: c.to, data: c.data, value: c.value, chainId: base.id });
        const receipt = await waitForTransactionReceipt(config, { hash, chainId: base.id });
        if (receipt.status !== "success") throw new Error(`step ${i + 1} of ${calls.length} failed on chain`);
        hashes.push(hash);
      }
      setState({ step: "done", hashes });
      return true;
    } catch (e) {
      const message = (e as { shortMessage?: string; message?: string }).shortMessage ?? (e as Error).message;
      setState({ step: "failed", message: /reject|denied/i.test(message) ? "You cancelled in your wallet. Nothing was changed." : message });
      return false;
    }
  }

  return { state, sign, reset: () => setState({ step: "idle" }) };
}
