import { Pose, Section, SectionHead } from "./ui";

const steps = [
  {
    n: "01",
    title: "Connect your wallet",
    text: "Capybara reads the tokenized stocks you hold on Base. Nothing moves until you sign.",
  },
  {
    n: "02",
    title: "Choose how much cash",
    text: "Capybara offers at most 70% of what Aave would lend, and shows the price each stock would have to fall to before it is sold.",
  },
  {
    n: "03",
    title: "Sign once",
    text: "Your shares are pledged to Aave and USDC lands in your wallet in the same batch. Either all of it happens or none of it does.",
  },
  {
    n: "04",
    title: "Pay back when you like",
    text: "Repay any amount at any time. Clear the loan and your shares come back to your wallet.",
  },
];

export function Steps() {
  return (
    <Section bordered>
      <SectionHead label="How it works" first="Four steps for you" second="Aave underneath" pose={<Pose name="story-3-steps" alt="A capybara putting its share in a glass jar while dollar coins come out" />} side="left" />

      <div className="mt-10 divide-y divide-[var(--color-line)] border-y border-[var(--color-line)]">
        {steps.map((step) => (
          <div key={step.n} className="grid gap-3 py-7 md:grid-cols-[4rem_1fr]">
            <span className="tabular text-[14px] text-[var(--color-muted)]">{step.n}</span>
            <div>
              <h3 className="text-[19px] font-medium tracking-[-0.01em]">{step.title}</h3>
              <p className="mt-2 max-w-[56ch] text-[16px] leading-relaxed text-[var(--color-muted)]">{step.text}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
