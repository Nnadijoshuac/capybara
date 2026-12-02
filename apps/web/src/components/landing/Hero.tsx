import Link from "next/link";
import { PhoneSky, RiverScene } from "./RiverScene";
import { ScrollAway } from "./ScrollAway";

// The hero is a screen of its own: exactly the viewport under the nav, so the next section never
// peeks in. The words sit centred in the sky, a little above the middle so the riverbank has room.
export function Hero({ ratePct }: { ratePct: string | null }) {
  return (
    <section className="relative flex h-[calc(100svh-61px)] min-h-[560px] items-center overflow-hidden">
      <PhoneSky />
      <RiverScene />
      {/* The river melts into the page instead of stopping at a hard line. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-10 bg-gradient-to-b sm:h-24 from-transparent to-[var(--color-paper)]" />

      <ScrollAway className="relative z-[1] mx-auto -mt-[12vh] max-w-2xl px-6 text-center">
        <h1 className="mx-auto max-w-[15ch] text-[clamp(2.25rem,5vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.035em]">
          Get dollars without <span className="font-normal italic text-[var(--color-muted)]">losing your shares</span>
        </h1>

        <p className="mx-auto mt-5 text-[15px] text-[var(--color-muted)] sm:text-[17px]">Selling ends your stake. Borrowing keeps it.</p>

        <div className="mt-8 flex flex-col items-center gap-3">
          <Link
            href="/app"
            className="rounded-[var(--radius-control)] bg-[var(--color-ink)] px-6 py-3.5 text-[15px] font-medium text-white transition-opacity hover:opacity-90"
          >
            Open the app
          </Link>
          <span className="max-w-[40ch] text-[13px] text-[var(--color-muted)]">
            {ratePct ? `About ${ratePct}% a year today.` : "Interest varies."} A big enough fall can still cost you the shares. Not available in the US.
          </span>
        </div>
      </ScrollAway>
    </section>
  );
}
