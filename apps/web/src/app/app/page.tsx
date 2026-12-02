import { AppShell } from "@/components/app/AppShell";
import { Providers } from "@/components/app/Providers";
import { Nav } from "@/components/landing/Nav";

export const metadata = { title: "Capybara app" };

export default function AppPage() {
  return (
    <>
      <Nav />
      <Providers>
        <AppShell />
      </Providers>
    </>
  );
}
