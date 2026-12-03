import { Bankr } from "@/components/landing/Bankr";
import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { Footer, Outro } from "@/components/landing/Outro";
import { Problem } from "@/components/landing/Problem";
import { Proof } from "@/components/landing/Proof";
import { Steps } from "@/components/landing/Steps";
import { WhyBase } from "@/components/landing/WhyBase";
export default function LandingPage() {
  return (
    <>
      <Nav />
      <Hero />
      <Problem />
      <Steps />
      <WhyBase />
      <Proof />
      <Bankr />
      <Outro />
      <Footer />
    </>
  );
}
