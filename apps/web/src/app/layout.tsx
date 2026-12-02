import type { ReactNode } from "react";

export const metadata = { title: "Capybara", description: "Borrow against your stocks on Base without selling them." };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "Inter, system-ui, sans-serif", margin: 0 }}>{children}</body>
    </html>
  );
}
