import { Pose, Section, SectionHead } from "./ui";

// Every figure comes from a run against Base mainnet state (pnpm roundtrip) or the test suite.
const figures = [
  ["5¢", "a week's loan on one Nvidia share"],
  ["70%", "the most of Aave's limit we offer"],
  ["35", "tests on the lending rules"],
];

export function Proof() {
  return (
    <Section bordered>
      <SectionHead label="What is actually built" first="Not a mockup" second="Real Aave, real prices" pose={<Pose name="story-5-proof" alt="A capybara checking its share through a magnifying glass" />} side="left" />

      <p className="mt-8 max-w-[52ch] text-[16px] leading-relaxed text-[var(--color-muted)]">
        We simulated a real Nvidia holder's loan on Base mainnet. Every share came back.
      </p>

      <div className="mt-9 grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-line)] bg-[var(--color-line)] sm:grid-cols-3">
        {figures.map(([figure, caption]) => (
          <div key={caption} className="bg-[var(--color-paper)] p-6">
            <p className="tabular text-[30px] font-semibold tracking-[-0.03em]">{figure}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-[var(--color-muted)]">{caption}</p>
          </div>
        ))}
      </div>

      <p className="mt-6 text-[14px] text-[var(--color-muted)]">We lend well under Aave&apos;s limit, and less again on weekends.</p>
    </Section>
  );
}
