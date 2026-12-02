import { Pose, Section, SectionHead } from "./ui";

// Every figure comes from a run against Base mainnet state (pnpm roundtrip) or the test suite.
const figures = [
  ["5¢", "for a week's loan against one Nvidia share"],
  ["70%", "of Aave's limit, the most Capybara offers"],
  ["35", "tests on the rules that decide what to lend"],
];

export function Proof() {
  return (
    <Section bordered>
      <SectionHead label="What is actually built" first="Not a mockup" second="Real Aave, real prices" pose={<Pose name="story-5-proof" alt="A capybara checking its share through a magnifying glass" />} side="left" />

      <p className="mt-8 max-w-[54ch] text-[16px] leading-relaxed text-[var(--color-muted)]">
        A wallet that holds Nvidia on Base today ran the exact batch Capybara asks you to sign: pledge one
        share, borrow, pay it all back a week later. Every share came back. Aave&apos;s own safety number and
        Capybara&apos;s agreed to three decimal places.
      </p>

      <div className="mt-9 grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-line)] bg-[var(--color-line)] sm:grid-cols-3">
        {figures.map(([figure, caption]) => (
          <div key={caption} className="bg-[var(--color-paper)] p-6">
            <p className="tabular text-[30px] font-semibold tracking-[-0.03em]">{figure}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-[var(--color-muted)]">{caption}</p>
          </div>
        ))}
      </div>

      <p className="mt-6 max-w-[64ch] text-[14px] leading-relaxed text-[var(--color-muted)]">
        The cap is deliberate. Aave sells your shares the moment the loan reaches its limit, so Capybara stays
        well under it, and lower still from Friday evening to Sunday evening, when stock prices hold still and
        then move in one jump.
      </p>
    </Section>
  );
}
