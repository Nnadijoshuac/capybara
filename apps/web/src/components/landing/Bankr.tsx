import { Heading, Label, REPO, Section } from "./ui";

export const BANKR_INSTALL = `install the capybara skill from ${REPO}/tree/main/skills/capybara`;

// The exchange as the skill really runs it. The numbers are from a mainnet dry run for a real
// Nvidia holder (3 Dec 2026); they move with the price.
const chat: [who: "you" | "bankr", text: string][] = [
  ["you", "I need $250 but I don't want to sell my NVDA"],
  ["bankr", "Borrow $250 against 3.49 of your NVDA? Safe unless NVDA falls below $102, 30% under today. About 18¢ a week."],
  ["you", "yes"],
  ["bankr", "Done. $250 is in your wallet and your NVDA is still yours."],
];

export function Bankr() {
  return (
    <div id="bankr" className="scroll-mt-16">
    <Section bordered>
      <div className="grid gap-12 md:grid-cols-2 md:items-end">
        <div>
          <Label>Bankr</Label>
          <Heading first="Rather just ask?" second="Say it. Keep your shares." />
          <p className="mt-6 max-w-[42ch] text-[16px] leading-relaxed text-[var(--color-muted)]">
            Install Capybara in your Bankr agent. It checks the loan here, then your own Bankr wallet sends it.
          </p>
          <p className="mt-6 text-[13px] text-[var(--color-muted)]">Tell Bankr:</p>
          <p className="mt-2 break-words rounded-[var(--radius-control)] bg-[var(--color-surface)] px-4 py-3 font-mono text-[13px] leading-relaxed">
            {BANKR_INSTALL}
          </p>
          <a href={`${REPO}/tree/main/skills/capybara`} className="mt-4 inline-block text-[14px] font-medium text-[var(--color-accent)] hover:underline">
            How the skill works
          </a>
        </div>

        <div className="space-y-3" aria-label="An example conversation with Bankr">
          {chat.map(([who, text], i) => (
            <p
              key={i}
              className={`max-w-[34ch] rounded-[18px] px-4 py-3 text-[15px] leading-relaxed ${
                who === "you" ? "ml-auto bg-[var(--color-ink)] text-white" : "bg-[var(--color-surface)]"
              }`}
            >
              {text}
            </p>
          ))}
        </div>
      </div>
    </Section>
    </div>
  );
}
