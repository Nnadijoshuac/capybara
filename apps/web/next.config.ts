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
};

export default config;
