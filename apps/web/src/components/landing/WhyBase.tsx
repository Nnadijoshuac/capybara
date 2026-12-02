import { Pose, Section, SectionHead } from "./ui";

const reasons = [
  ["Real shares", "Every token is backed by a real share."],
  ["A lender that already works", "Aave has lent against these stocks since September."],
  ["Open on Sundays", "Borrow or repay any time. We lend less on weekends."],
  ["No credit check", "Your shares are the security."],
];

export function WhyBase() {
  return (
    <Section bordered>
      <SectionHead label="Why Base" first="The shares and the lender" second="are already on the same chain" pose={<Pose name="story-4-why" alt="A capybara relaxing in a pool with its share floating beside it" />} />

      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <p className="max-w-[40ch] text-[16px] leading-relaxed text-[var(--color-muted)]">
          You sign once. Your shares are pledged and the dollars arrive together, or nothing happens.
        </p>

        <dl className="space-y-5">
          {reasons.map(([term, def]) => (
            <div key={term} className="border-b border-[var(--color-line)] pb-5">
              <dt className="text-[15px] font-medium">{term}</dt>
              <dd className="mt-1 max-w-[46ch] text-[15px] leading-relaxed text-[var(--color-muted)]">{def}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
