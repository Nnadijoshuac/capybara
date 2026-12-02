import Image from "next/image";
import Link from "next/link";

export function Hero() {
  return (
    <section>
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-14 text-center sm:pt-20">
        <Image src="/poses/story-1-hero.png" alt="A capybara hugging its share and holding dollar coins" width={150} height={150} priority className="mx-auto mb-6" />
        <h1 className="mx-auto max-w-[15ch] text-[clamp(2.25rem,5vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.035em]">
          Get cash without selling{" "}
          <span className="font-normal italic text-[var(--color-muted)]">your shares</span>
        </h1>

        <p className="mx-auto mt-5 max-w-[42ch] text-[16px] leading-relaxed text-[var(--color-muted)]">
          Borrow dollars against the Apple, Nvidia or Tesla shares you hold on Base. No credit check, and
          the shares stay yours. You see the price that would cost you them before you sign anything.
        </p>

        <div className="mt-8 flex justify-center">
          <Link
            href="/app"
            className="rounded-[var(--radius-control)] bg-[var(--color-ink)] px-6 py-3.5 text-[15px] font-medium text-white transition-opacity hover:opacity-90"
          >
            Open the app
          </Link>
        </div>

        <p className="mt-6 text-[13px] text-[var(--color-muted)]">
          Loans come from Aave&apos;s stock lending market on Base. Not available in the United States.
        </p>
      </div>
    </section>
  );
}
