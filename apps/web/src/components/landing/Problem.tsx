import { Pose, Section, SectionHead } from "./ui";

export function Problem() {
  return (
    <Section bordered>
      <SectionHead label="The problem" first="Today, getting money means selling" second="and losing the shares for good" pose={<Pose name="story-2-problem" alt="A worried capybara clutching its share over an empty wallet" />} />

      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <p className="max-w-[40ch] text-[16px] leading-relaxed text-[var(--color-muted)]">
          Banks lend against shares only if you are rich. Aave lends to anyone on Base, but it is built for experts.
        </p>

        <ul className="space-y-3 text-[16px] leading-relaxed">
          {[
            "What if you could get the money and keep the shares?",
            "What if it took one tap?",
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
