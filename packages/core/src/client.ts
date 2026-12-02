import { createPublicClient, http } from "viem";
import { base } from "viem/chains";

// Reads are made against real Base mainnet. There is no mock chain anywhere in this repo.
export function baseClient(rpcUrl = process.env.BASE_RPC_URL ?? "https://mainnet.base.org") {
  return createPublicClient({ chain: base, transport: http(rpcUrl, { batch: true, retryCount: 3 }) });
}

export type BaseClient = ReturnType<typeof baseClient>;
