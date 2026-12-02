import { createConfig, http } from "wagmi";
import { base } from "wagmi/chains";
import { baseAccount, injected } from "wagmi/connectors";

// Base mainnet only. Base Account comes first: a passkey smart wallet that signs a whole batch at
// once, so "Get cash" is one approval. Any browser wallet works too, one transaction at a time.
// The browser reads through Base's public RPC; the keyed RPC stays on the server.
export const wagmiConfig = createConfig({
  chains: [base],
  connectors: [baseAccount({ appName: "Capybara", appLogoUrl: "https://raw.githubusercontent.com/Nnadijoshuac/capybara/main/apps/web/public/capybara-logo.png" }), injected()],
  transports: { [base.id]: http("https://mainnet.base.org") },
  ssr: true,
});
