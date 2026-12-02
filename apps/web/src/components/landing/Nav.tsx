import Image from "next/image";
import Link from "next/link";
import { REPO } from "./ui";

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[var(--color-paper)]/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/capybara-wave.png" alt="" width={34} height={34} priority />
          <span className="text-[16px] font-semibold tracking-[-0.02em]">Capybara</span>
        </Link>
        <a href={REPO} className="text-[14px] text-[var(--color-muted)] transition-colors hover:text-[var(--color-ink)]">
          Source
        </a>
      </div>
    </header>
  );
}
