import { Pose, Section, SectionHead } from "./ui";

export function Problem() {
  return (
    <Section bordered>
      <SectionHead label="The problem" first="Selling is the only option today" second="It shouldn't be" pose={<Pose name="story-2-problem" alt="A worried capybara clutching its share over an empty wallet" />} />

      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <div className="max-w-[46ch] space-y-4 text-[16px] leading-relaxed text-[var(--color-muted)]">
          <p>
            The way around it already exists. It is called securities-backed lending, and it is how wealthy
            people pay for things without selling what they own.
          </p>
          <p>It needs a private bank, a six-figure minimum and days of paperwork.</p>
          <p className="text-[var(--color-ink)]">
            On Base, Aave already lends against Coinbase&apos;s tokenized shares, to anyone. Using it means
            learning hubs, collateral factors and health factors first. Most people stop there.
          </p>
        </div>

        <ul className="space-y-3 text-[16px] leading-relaxed">
          {[
            "What if your shares could get you a loan?",
            "What if it took one tap?",
            "What if you always knew the price that would cost you your stock?",
          ].map((line) => (
            <li key={line} className="border-b border-[var(--color-line)] pb-3 italic text-[var(--color-muted)]">
              {line}
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
