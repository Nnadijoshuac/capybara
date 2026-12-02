import type { Address } from "viem";
import type { Call } from "./actions";
import type { BaseClient } from "./client";

export type DryRun =
  | { ok: true; gasUsed: bigint }
  | { ok: false; failedAt: number; error: string };

// Before a user is asked to sign anything, the exact batch runs as their wallet against the latest
// Base state. If any step would revert (a paused reserve, a frozen token, a price that moved, not
// enough USDC to repay) they see why, instead of paying gas for a failed transaction.
export async function dryRun(client: BaseClient, user: Address, calls: Call[]): Promise<DryRun> {
  const [block] = await client.simulateBlocks({
    validation: false,
    blocks: [{ calls: calls.map((c) => ({ ...c, from: user })) }],
  });
  const results = block!.calls;
  const failedAt = results.findIndex((r) => r.status !== "success");
  if (failedAt >= 0) {
    const r = results[failedAt]!;
    return { ok: false, failedAt, error: r.error?.message ?? "reverted" };
  }
  return { ok: true, gasUsed: results.reduce((s, r) => s + r.gasUsed, 0n) };
}
