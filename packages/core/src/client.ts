import { createPublicClient, fallback, http } from "viem";
import { base } from "viem/chains";

// Reads are made against real Base mainnet. There is no mock chain anywhere in this repo.
//
// A full market read is about sixty contract reads. Sent one by one they burst past the free RPC
// tier's per-second budget (Alchemy answers 429), so reads made in the same tick are folded into
// a single Multicall3 call, which Base has at the canonical address. If the keyed RPC still says
// "too many requests", Base's public endpoint takes over for that request.
const PUBLIC_RPC = "https://mainnet.base.org";

export function baseClient(rpcUrl = process.env.BASE_RPC_URL ?? PUBLIC_RPC) {
  const transports = [http(rpcUrl, { retryCount: 2, retryDelay: 300 })];
  if (rpcUrl !== PUBLIC_RPC) transports.push(http(PUBLIC_RPC, { retryCount: 2, retryDelay: 500 }));
  return createPublicClient({
    chain: base,
    batch: { multicall: { wait: 16 } },
    transport: fallback(transports),
  });
}

export type BaseClient = ReturnType<typeof baseClient>;
