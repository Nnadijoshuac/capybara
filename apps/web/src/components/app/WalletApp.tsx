"use client";

import { AppShell } from "./AppShell";
import { Providers } from "./Providers";

export function WalletApp({ viewOnly }: { viewOnly: boolean }) {
  return (
    <Providers>
      <AppShell viewOnly={viewOnly} />
    </Providers>
  );
}
