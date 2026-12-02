import Image from "next/image";
import Link from "next/link";

export function Outro() {
  return (
    <section className="border-t border-[var(--color-line)] bg-[var(--color-surface)]">
      <div className="mx-auto max-w-5xl px-6 py-24 text-center sm:py-28">
        <Image src="/poses/story-6-closing.png" alt="A capybara asleep, still holding its share, with dollar coins beside it" width={190} height={190} className="mx-auto" />
        <h2 className="mx-auto mt-6 max-w-[18ch] text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-[1.05] tracking-[-0.03em]">
          Sell, and they&apos;re gone.
          <span className="block font-normal italic text-[var(--color-muted)]">Borrow, and they&apos;re still yours.</span>
        </h2>
        <div className="mt-9 flex justify-center">
          <Link
            href="/app"
            className="rounded-[var(--radius-control)] bg-[var(--color-ink)] px-6 py-3.5 text-[15px] font-medium text-white transition-opacity hover:opacity-90"
          >
            Open the app
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-[var(--color-line)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-[13px] text-[var(--color-muted)]">
        <span>Capybara, borrow against what you own. Not available in the US.</span>
        <a href="https://www.base.org/stocksmaxxing" className="hover:text-[var(--color-ink)]">
          Built for Base Stocks Maxxing, on Aave and Coinbase tokenized stocks
        </a>
      </div>
    </footer>
  );
}
