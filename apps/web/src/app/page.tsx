import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { Footer, Outro } from "@/components/landing/Outro";
import { Problem } from "@/components/landing/Problem";
import { Proof } from "@/components/landing/Proof";
import { Steps } from "@/components/landing/Steps";
import { WhyBase } from "@/components/landing/WhyBase";

// Every claim on this page is something the code in this repo does today.
export default function LandingPage() {
  return (
    <>
      <Nav />
      <Hero />
      <Problem />
      <Steps />
      <WhyBase />
      <Proof />
      <Outro />
      <Footer />
    </>
  );
}
