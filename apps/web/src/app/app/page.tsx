import { headers } from "next/headers";
import { ClientApp } from "@/components/app/ClientApp";
import { Nav } from "@/components/landing/Nav";

export const metadata = { title: "Capybara app" };

export default async function AppPage() {
  // US visitors see the app but cannot connect a wallet: see proxy.ts.
  const viewOnly = (await headers()).get("x-vercel-ip-country") === "US";
  return (
    <>
      <Nav />
      <ClientApp viewOnly={viewOnly} />
    </>
  );
}
