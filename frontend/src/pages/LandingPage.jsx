import {
  DifferenceScrollSection,
  HeroSection,
  ProblemScrollSection,
} from '../components/landing/LandingHeroAndNarrative';
import {
  CapabilitiesGridSection,
  HowItWorksSection,
  SecurityAndCtaSection,
  SignatureChainSection,
} from '../components/landing/LandingCapabilitiesAndChain';

export function LandingPage({ onLaunchApp }) {
  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="bg-[#101110] text-[#E8E9E4]">
      <HeroSection
        onStartInvestigation={onLaunchApp}
        onExplorePlatform={() => scrollToSection('investigations-narrative')}
      />
      <ProblemScrollSection />
      <DifferenceScrollSection />
      <HowItWorksSection />
      <CapabilitiesGridSection />
      <SignatureChainSection />
      <SecurityAndCtaSection onLaunchApp={onLaunchApp} />
    </main>
  );
}
