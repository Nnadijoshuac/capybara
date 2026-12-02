// Aave V4 on Base, Equities Hub. Taken from aave.com/docs/reference/addresses (market v4-base)
// on 2 Dec 2026 and checked on chain. The stock tokens themselves are not listed here: the
// spoke is the source of truth for which stocks it accepts, so we read them from it.
export const BASE_CHAIN_ID = 8453;

export const AAVE_V4_BASE = {
  equitiesHub: "0xa4d5947Eb727A052bae69C593FfC84247EC9864E",
  mag7Spoke: "0x17905Db0e4A3514467539956c084180616AE7B8D",
  mag7Oracle: "0xaBaf048fD7675Ea34a84332371ffd5D55E322A47",
  treasurySpoke: "0x5F8d0102F5B51Fae6DE9d2F2561bda63Fb5Db674",
  equitiesRateStrategy: "0x3b0c5FbEff9d32fB6bB706bACc988c88b1871770",
} as const;

// Coinbase's on-chain registry for tokenized stocks: multiplier and pause flag per token.
export const COINBASE_STOCK_REGISTRY = "0x3f3E8cf41cdd3b1D118c16471aB0113DfDDd5CaD";
