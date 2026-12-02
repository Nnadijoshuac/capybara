import Image from "next/image";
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

/** A section's own capybara, beside its heading. */
export function Pose({ name, alt }: { name: string; alt: string }) {
  return <Image src={`/poses/${name}.png`} alt={alt} width={132} height={132} className="h-24 w-24 shrink-0 sm:h-[132px] sm:w-[132px]" />;
}

/** Label and heading on one side, the section's capybara on the other. Sections alternate. */
export function SectionHead({ label, first, second, pose, side = "right" }: { label: string; first: string; second: string; pose: ReactNode; side?: "left" | "right" }) {
  return (
    <div className={`flex flex-col-reverse gap-6 sm:items-end sm:justify-between ${side === "left" ? "sm:flex-row-reverse" : "sm:flex-row"}`}>
      <div>
        <Label>{label}</Label>
        <Heading first={first} second={second} />
      </div>
      {pose}
    </div>
  );
}
