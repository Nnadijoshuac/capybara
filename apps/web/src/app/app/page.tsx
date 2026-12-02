import { Nav } from "@/components/landing/Nav";

// The app screen is designed next. The API it will call is already live under /api.
export default function AppPage() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em]">The app is being built</h1>
        <p className="mt-3 text-[15px] text-[var(--color-muted)]">Check back soon.</p>
      </main>
    </>
  );
}
