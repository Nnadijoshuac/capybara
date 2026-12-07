"use client";

import dynamic from "next/dynamic";

// The wallet SDKs only make sense in a browser, and their Node builds drag in server packages
// Capybara never uses. The app part of the page is therefore rendered client-side only.
const App = dynamic(() => import("./WalletApp").then((m) => m.WalletApp), {
  ssr: false,
  loading: () => <p className="mt-24 text-center text-[15px] text-[var(--color-muted)]">Loading…</p>,
});

export function ClientApp({ viewOnly }: { viewOnly: boolean }) {
  return <App viewOnly={viewOnly} />;
}
