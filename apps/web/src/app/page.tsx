import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { Footer, Outro } from "@/components/landing/Outro";
import { Problem } from "@/components/landing/Problem";
import { Proof } from "@/components/landing/Proof";
import { Steps } from "@/components/landing/Steps";
import { WhyBase } from "@/components/landing/WhyBase";
import { market } from "@/lib/server";

// The rate in the hero is Aave's live USDC borrow rate, read from Base at most once an hour.
export const revalidate = 3600;

async function ratePct(): Promise<string | null> {
  try {
    const m = await market();
    return (Number(m.usdcBorrowRateRay) / 1e25).toFixed(1);
  } catch {
    return null; // never show a made-up number
  }
}

// Every claim on this page is something the code in this repo does today.
export default async function LandingPage() {
  return (
    <>
      <Nav />
      <Hero ratePct={await ratePct()} />
      <Problem />
      <Steps />
      <WhyBase />
      <Proof />
      <Outro />
      <Footer />
    </>
  );
}
