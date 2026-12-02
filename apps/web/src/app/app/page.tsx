import { ClientApp } from "@/components/app/ClientApp";
import { Nav } from "@/components/landing/Nav";

export const metadata = { title: "Capybara app" };

export default function AppPage() {
  return (
    <>
      <Nav />
      <ClientApp />
    </>
  );
}
