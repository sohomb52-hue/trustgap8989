import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CyberTopographyBackdrop } from '../components/CyberTopographyBackdrop';
import { ForensicHero3D } from '../components/landing/ForensicHero3D';
import {
  DifferenceScrollSection,
  ProblemScrollSection,
} from '../components/landing/LandingHeroAndNarrative';
import { ANALYSIS_MODES, CASE_DOSSIERS } from '../services/caseDossiersData';
import { RiskSummaryLine } from '../components/RiskBadgeText';
import { AsciiSchematic, TechnicalLabel, TgButton } from '../components/ui';

const HERO_WORDS = ['Every', 'scam', 'leaves', 'a', 'trail.'];

export function LandingPage({
  onLaunchApp,
  onNavigate,
  onOpenCaseStudy,
  onLaunchCaseWorkspace,
}) {
  const prefersReduced = useReducedMotion();
  const [activeModeId, setActiveModeId] = useState(ANALYSIS_MODES[0].id);

  const activeMode =
    ANALYSIS_MODES.find((mode) => mode.id === activeModeId) || ANALYSIS_MODES[0];

  return (
    <main className="text-[#E8E9E4]">
      {/* 1. Three.js 3D Chrome + Particle Hero over Cyber-Topography Studio Backdrop */}
      <section className="relative border-b border-[#343832] overflow-hidden">
        <CyberTopographyBackdrop variant="studio" />

        <div className="relative z-10 mx-auto grid min-h-[calc(100vh-58px)] max-w-[1360px] grid-cols-1 items-center gap-12 px-5 py-12 lg:grid-cols-12 lg:px-8 lg:py-16">
          <div className="lg:col-span-6 space-y-6">
            <TechnicalLabel tone="silver">
              DIGITAL FORENSICS · SOCIAL-ENGINEERING INTELLIGENCE
            </TechnicalLabel>

            <h1 className="font-display text-4xl font-bold tracking-tight text-[#E8E9E4] sm:text-5xl lg:text-[62px] lg:leading-[1.02] [text-wrap:balance]">
              {HERO_WORDS.map((word, idx) => (
                <motion.span
                  key={word + idx}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.055, ease: [0.16, 1, 0.3, 1] }}
                  className={`inline-block mr-3 ${
                    word === 'trail.' ? 'text-[#C8D76A]' : 'text-[#E8E9E4]'
                  }`}
                >
                  {word}
                </motion.span>
              ))}
            </h1>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.25 }}
              className="max-w-xl text-base leading-relaxed text-[#A1A59D] sm:text-[17px]"
            >
              Investigate suspicious URLs, messages, emails, documents, and QR artifacts inside one
              correlation workspace. Connect hidden indicators before fraud reaches the target.
            </motion.p>

            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.34 }}
              className="flex flex-wrap items-center gap-3.5 pt-2"
            >
              <TgButton
                variant="primary"
                size="lg"
                glyph="->"
                onClick={() => onLaunchApp('overview')}
              >
                Start an Investigation
              </TgButton>
              <TgButton
                variant="silver"
                size="lg"
                glyph="::"
                onClick={() => onNavigate('cases')}
              >
                Explore Case Dossiers
              </TgButton>
            </motion.div>

            {/* Open Hairline Technical Spec Strip */}
            <div className="grid grid-cols-3 gap-5 border-t border-[#343832] pt-6 max-w-lg">
              <div>
                <div className="font-mono-tabular text-[11px] text-[#737970]">ARTIFACTS</div>
                <div className="mt-1 font-display text-sm font-semibold text-[#CFD6D2]">
                  URL · EML · SMS · QR
                </div>
              </div>
              <div>
                <div className="font-mono-tabular text-[11px] text-[#737970]">CORE ENGINE</div>
                <div className="mt-1 font-display text-sm font-semibold text-[#CFD6D2]">
                  Rust SSRF + Graph
                </div>
              </div>
              <div>
                <div className="font-mono-tabular text-[11px] text-[#737970]">PROVENANCE</div>
                <div className="mt-1 font-display text-sm font-semibold text-[#C8D76A]">
                  Verified vs. Inferred
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <ForensicHero3D />
          </div>
        </div>
      </section>

      {/* 2. Three Ways TRUSTGAP Investigates (Open Hairline Grid, Zero Boxes) */}
      <section className="relative border-b border-[#343832] tg-studio-alt py-20 lg:py-28">
        <div className="mx-auto max-w-[1360px] px-5 lg:px-8 space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#343832] pb-8">
            <div className="max-w-2xl">
              <TechnicalLabel tone="silver">02 · THREE WAYS TRUSTGAP INVESTIGATES</TechnicalLabel>
              <h2 className="mt-3 font-display text-3xl font-bold text-[#E8E9E4] sm:text-4xl [text-wrap:balance]">
                Select an investigative pipeline to inspect its telemetry.
              </h2>
            </div>
            <TgButton
              variant="secondary"
              size="sm"
              glyph="->"
              onClick={() => onNavigate('capabilities')}
            >
              All Capabilities
            </TgButton>
          </div>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left Open Typographic Mode Index */}
            <div className="lg:col-span-5 divide-y divide-[#343832] border-t border-b border-[#343832]">
              {ANALYSIS_MODES.map((mode) => {
                const selected = mode.id === activeMode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setActiveModeId(mode.id)}
                    className={`block w-full py-5 pr-4 text-left transition-colors cursor-pointer border-l-2 ${
                      selected
                        ? 'border-l-[#C8D76A] pl-4 bg-[#20231F]'
                        : 'border-l-transparent pl-3 hover:border-l-[#CFD6D2]'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <span
                        className={`font-display text-2xl font-bold ${
                          selected ? 'text-[#C8D76A]' : 'text-[#737970]'
                        }`}
                      >
                        {mode.num}
                      </span>
                      <div className="space-y-1">
                        <div className="font-mono-tabular text-[11px] text-[#737970]">
                          {mode.code}
                        </div>
                        <h3 className="font-display text-lg font-semibold text-[#E8E9E4]">
                          {mode.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#A1A59D]">
                          {mode.shortDesc}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Unboxed Synchronized Pipeline Readout */}
            <div className="lg:col-span-7 lg:border-l lg:border-[#343832] lg:pl-10 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343832] pb-4">
                <div>
                  <TechnicalLabel tone="citron">{activeMode.code}</TechnicalLabel>
                  <h3 className="mt-1 font-display text-2xl font-bold text-[#E8E9E4]">
                    {activeMode.title}
                  </h3>
                </div>
                <TgButton
                  variant="primary"
                  size="sm"
                  glyph="->"
                  onClick={() => onLaunchApp(activeMode.metrics[2].value)}
                >
                  Open Pipeline
                </TgButton>
              </div>

              <AsciiSchematic
                caption={`PIPELINE TELEMETRY · MODE ${activeMode.num}`}
                lines={activeMode.asciiSchematic.map((line, idx) => ({
                  text: line,
                  toneClass:
                    idx === 2 || idx === 3 ? 'text-[#C8D76A]' : 'text-[#CFD6D2]',
                }))}
              />

              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 pt-2">
                <div className="space-y-2.5">
                  <TechnicalLabel>EXTRACTION SCOPE</TechnicalLabel>
                  <ul className="space-y-2.5 text-xs leading-relaxed text-[#A1A59D]">
                    {activeMode.deliverables.map((item, i) => (
                      <li key={i} className="border-l-2 border-[#C8D76A] pl-3 text-[#E8E9E4]">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-4 border-t sm:border-t-0 sm:border-l border-[#343832] pt-4 sm:pt-0 sm:pl-6">
                  {activeMode.metrics.slice(0, 2).map((m) => (
                    <div key={m.label}>
                      <div className="font-mono-tabular text-[10px] text-[#737970]">{m.label}</div>
                      <div className="mt-1 font-mono-tabular text-xs font-medium text-[#CFD6D2]">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Selected Case Dossiers (3-Column Hairline Ledger, Zero Boxes) */}
      <section className="relative border-b border-[#343832] overflow-hidden py-20 lg:py-28">
        <CyberTopographyBackdrop variant="studio" />

        <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8 space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#343832] pb-8">
            <div className="max-w-2xl">
              <TechnicalLabel tone="silver">03 · SELECTED CASE DOSSIERS</TechnicalLabel>
              <h2 className="mt-3 font-display text-3xl font-bold text-[#E8E9E4] sm:text-4xl [text-wrap:balance]">
                Reconstructed Chains Across Real Attack Patterns
              </h2>
            </div>
            <TgButton
              variant="silver"
              size="sm"
              glyph="->"
              onClick={() => onNavigate('cases')}
            >
              View Full Archive
            </TgButton>
          </div>

          <div className="grid grid-cols-1 divide-y lg:divide-y-0 lg:divide-x divide-[#343832] border-t border-b border-[#343832] lg:grid-cols-3">
            {CASE_DOSSIERS.map((dossier, idx) => (
              <div
                key={dossier.slug}
                className={`py-8 lg:py-10 flex flex-col justify-between space-y-6 ${
                  idx === 0 ? 'lg:pr-8' : idx === 1 ? 'lg:px-8' : 'lg:pl-8'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between font-mono-tabular text-xs">
                    <span className="text-[#C8D76A]">DOSSIER {dossier.index}</span>
                    <span className="text-[#737970]">{dossier.date}</span>
                  </div>

                  <h3 className="font-display text-xl font-bold text-[#E8E9E4]">
                    {dossier.title}
                  </h3>

                  <p className="text-xs leading-relaxed text-[#A1A59D]">{dossier.summary}</p>

                  <RiskSummaryLine
                    level={dossier.riskLevel}
                    score={dossier.riskScore}
                    confidence={dossier.confidence / 100}
                  />
                </div>

                <div className="space-y-4 border-t border-[#343832] pt-4">
                  <div className="font-mono-tabular text-[11px] text-[#737970]">
                    {dossier.artifactTypes.map((t) => t.toUpperCase()).join(' · ')}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <TgButton
                      variant="primary"
                      size="sm"
                      glyph="->"
                      onClick={() => onOpenCaseStudy(dossier.slug)}
                    >
                      Read Dossier
                    </TgButton>
                    <TgButton
                      variant="secondary"
                      size="sm"
                      onClick={() => onLaunchCaseWorkspace(dossier.sandboxCaseId)}
                    >
                      Graph View
                    </TgButton>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Scroll Storytelling: Anatomy & Graph Assembly */}
      <ProblemScrollSection />
      <DifferenceScrollSection />

      {/* 5. Forensic Discipline / Craft Monograph & Final CTA */}
      <section className="tg-studio-alt py-20 lg:py-28">
        <div className="mx-auto max-w-[1360px] px-5 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center border-t border-[#343832] pt-12">
            <div className="lg:col-span-7 space-y-4">
              <TechnicalLabel tone="silver">06 · FORENSIC DISCIPLINE</TechnicalLabel>
              <h2 className="font-display text-3xl font-bold text-[#E8E9E4] sm:text-5xl [text-wrap:balance]">
                Every signal audited. Every inference disclosed.
              </h2>
              <p className="max-w-2xl text-base leading-relaxed text-[#A1A59D]">
                TRUSTGAP never disguises heuristics as verified facts or fabricates threat alerts
                when external feeds are unreachable. Inspect every redirect hop, MIME header diff,
                and confidence weight inside one reproducible investigation workspace.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-wrap gap-3 lg:justify-end">
              <TgButton
                variant="silver"
                size="lg"
                glyph="::"
                onClick={() => onNavigate('brief')}
              >
                Submit Triage Brief
              </TgButton>
              <TgButton
                variant="primary"
                size="lg"
                glyph="->"
                onClick={() => onLaunchApp('overview')}
              >
                Launch Investigator
              </TgButton>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
