import { Pose, Section, SectionHead } from "./ui";

const reasons = [
  ["One real share behind every token", "Coinbase holds a share of the company for each token it issues on Base."],
  ["A lender that already works", "Aave's Equities Hub has lent against these stocks since September. Capybara adds no contract of its own."],
  ["Open on a Sunday", "Borrow or repay at any hour. Capybara lends less while the stock market is shut, because prices jump when it reopens."],
  ["No credit file", "The shares are the security, so there is nothing to score."],
];

export function WhyBase() {
  return (
    <Section bordered>
      <SectionHead label="Why Base" first="The shares and the lender" second="are already on the same chain" pose={<Pose name="story-4-why" alt="A capybara relaxing in a pool with its share floating beside it" />} />

      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <p className="max-w-[46ch] text-[16px] leading-relaxed text-[var(--color-muted)]">
          Pledging the shares and receiving the dollars happen in one batch you sign once. There is no moment
          where your stock is locked and the money has not arrived. Capybara only puts a clear screen in front
          of what Base and Aave already do.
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
