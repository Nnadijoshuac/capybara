"use client";

import type { Address } from "viem";
import type { Account, Market } from "@/lib/client";

// Filled in next: what is owed, the safe line, pay back and take shares back.
export function LoanCard(_: { user: Address; account: Account; market: Market; canSign: boolean; onDone: () => void }) {
  return null;
}
