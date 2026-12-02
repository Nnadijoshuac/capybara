import Link from "next/link";
import { RiverScene } from "./RiverScene";

// The hero is a screen of its own: exactly the viewport under the nav, so the next section never
// peeks in. The words sit in the empty sky, the riverbank fills the bottom.
export function Hero() {
  return (
    <section className="relative h-[calc(100svh-61px)] min-h-[560px] overflow-hidden">
      <RiverScene />

      <div className="relative z-10 mx-auto max-w-2xl px-6 pt-[9vh] text-center sm:pt-[11vh]">
        <h1 className="mx-auto max-w-[15ch] text-[clamp(2.25rem,5vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.035em]">
          Get cash without selling <span className="font-normal italic text-[var(--color-muted)]">your shares</span>
        </h1>

        <p className="mx-auto mt-5 text-[17px] text-[var(--color-muted)]">Borrow dollars against your stocks. Keep the shares.</p>

        <div className="mt-8 flex flex-col items-center gap-3">
          <Link
            href="/app"
            className="rounded-[var(--radius-control)] bg-[var(--color-ink)] px-6 py-3.5 text-[15px] font-medium text-white transition-opacity hover:opacity-90"
          >
            Open the app
          </Link>
          <span className="text-[13px] text-[var(--color-muted)]">Not available in the US.</span>
        </div>
      </div>
    </section>
  );
}
