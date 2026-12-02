import type { ReactNode } from "react";

export const REPO = "https://github.com/Nnadijoshuac/capybara";

export function Section({ children, bordered }: { children: ReactNode; bordered?: boolean }) {
  return (
    <section className={bordered ? "border-t border-[var(--color-line)]" : undefined}>
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20 md:py-24">{children}</div>
    </section>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="text-[13px] font-medium text-[var(--color-accent)]">{children}</p>;
}

/** A plain statement, then the muted italic line that finishes the thought. */
export function Heading({ first, second }: { first: string; second: string }) {
  return (
    <h2 className="mt-5 max-w-[20ch] text-[clamp(1.75rem,4vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.03em]">
      {first}
      <span className="block font-normal italic text-[var(--color-muted)]">{second}</span>
    </h2>
  );
}
