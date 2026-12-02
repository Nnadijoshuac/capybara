import type { NextConfig } from "next";

// One .env.local at the repo root serves the scripts and the app.
try {
  process.loadEnvFile("../../.env.local");
} catch {
  // not present in production; Vercel provides the variables
}

const config: NextConfig = {
  // core is TypeScript source shared with the scripts; Next compiles it with the app.
  transpilePackages: ["@capybara/core"],
  // The Base Account SDK pulls in Coinbase's CDP SDK, which imports x402 payment packages lazily.
  // They are optional peers for features Capybara never uses, so they resolve to an empty module.
  turbopack: {
    resolveAlias: Object.fromEntries(
      [
        "@x402/core/client",
        "@x402/core/schemas",
        "@x402/core/server",
        "@x402/evm",
        "@x402/evm/exact/client",
        "@x402/evm/exact/server",
        "@x402/evm/upto/client",
        "@x402/evm/upto/server",
        "@x402/express",
        "@x402/extensions/bazaar",
        "@x402/fetch",
        "@x402/svm/exact/client",
        "@x402/svm/exact/server",
        "@x402/svm/upto/client",
        "@x402/svm/upto/server",
      ].map((m) => [m, "./src/lib/unused-optional.js"]),
    ),
  },
};

export default config;
