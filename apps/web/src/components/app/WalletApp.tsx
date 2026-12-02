"use client";

import { AppShell } from "./AppShell";
import { Providers } from "./Providers";

export function WalletApp() {
  return (
    <Providers>
      <AppShell />
    </Providers>
  );
}
