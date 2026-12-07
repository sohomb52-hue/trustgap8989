import { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { TechnicalLabel, TgButton } from '../ui';

const HERO_HEADLINE_WORDS = ['Every', 'scam', 'leaves', 'a', 'trail.'];

const PROBLEM_STAGES = [
  {
    step: '01',
    title: 'A message arrives.',
    detail:
      'An unsolicited WhatsApp note, SMS delivery notice, or recruitment email opens the interaction outside verified channels.',
    artifactType: 'INITIAL CONTACT',
    excerpt: '"Your onboarding slot is reserved. Reply to confirm within 12 hours."',
    signal: 'Urgency pressure · Unverified sender handle',
    accent: '#7896AE',
  },
  {
    step: '02',
    title: 'Trust is established.',
    detail:
      'The sender references real company names, role titles, or fabricated ticket IDs to appear routine and authoritative.',
    artifactType: 'IMPERSONATION',
    excerpt: 'Brand reference matches corporate HR language while Reply-To diverges.',
    signal: 'Authority framing · Header mismatch',
    accent: '#D4A05C',
  },
  {
    step: '03',
    title: 'A link is introduced.',
    detail:
      'Once credibility feels normal, the conversation pivots to a lookalike portal or shortened redirect URL.',
    artifactType: 'INFRASTRUCTURE HOP',
    excerpt: 'https://careers-portal-verify.example/onboarding-step-2',
    signal: 'RDAP domain age: 9 days · Multi-label lookalike',
    accent: '#D4A05C',
  },
  {
    step: '04',
    title: 'Information is requested.',
    detail:
      'The destination collects identity documents, one-time passwords, or account credentials under verification pretexts.',
    artifactType: 'CREDENTIAL HARVEST',
    excerpt: 'Form fields solicit government ID scan and banking verification OTP.',
    signal: 'Sensitive credential solicitation rule triggered',
    accent: '#D85D55',
  },
  {
    step: '05',
    title: 'Money or credentials are targeted.',
    detail:
      'A QR code or payment URI completes the chain with an advance registration fee or irreversible transfer.',
    artifactType: 'FINANCIAL TARGET',
    excerpt: 'upi://pay?pa=onboarding-desk@bank&am=1500 (decoded from screenshot QR)',
    signal: 'Direct payment URI · High-risk chain convergence',
    accent: '#D85D55',
  },
];

export function HeroSection({ onStartInvestigation, onExplorePlatform }) {
  const prefersReduced = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 24 });
  const sy = useSpring(my, { stiffness: 120, damping: 24 });

  const handlePointerMove = (e) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mx.set(nx * -12);
    my.set(ny * -12);
  };

  return (
    <section
      id="platform"
      onMouseMove={handlePointerMove}
      className="relative border-b border-[#343832] bg-[#101110] tg-grid-bg overflow-hidden"
    >
      <div className="mx-auto grid min-h-[calc(100vh-57px)] max-w-[1360px] grid-cols-1 items-center gap-10 px-5 py-14 lg:grid-cols-12 lg:px-8 lg:py-20">
        {/* Left Editorial Narrative */}
        <div className="lg:col-span-6 space-y-6">
          <TechnicalLabel>DIGITAL FORENSICS &amp; ATTACK CHAIN INTELLIGENCE</TechnicalLabel>

          <h1 className="font-display text-4xl font-semibold tracking-tight text-[#E8E9E4] sm:text-5xl lg:text-[58px] lg:leading-[1.06] [text-wrap:balance]">
            {HERO_HEADLINE_WORDS.map((word, idx) => (
              <motion.span
                key={word + idx}
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                className={`inline-block mr-3 ${word === 'trail.' ? 'text-[#C8D76A]' : ''}`}
              >
                {word}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.32 }}
            className="max-w-xl text-base leading-relaxed text-[#A1A59D] sm:text-lg"
          >
            Investigate suspicious digital interactions. Connect hidden indicators. Understand the
            attack before it reaches you.
          </motion.p>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.42 }}
            className="flex flex-wrap items-center gap-3 pt-2"
          >
            <TgButton variant="primary" size="lg" onClick={onStartInvestigation}>
              <span>Start an Investigation</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </TgButton>
            <TgButton variant="secondary" size="lg" onClick={onExplorePlatform}>
              Explore the Platform
            </TgButton>
          </motion.div>

          <div className="grid grid-cols-3 gap-4 border-t border-[#343832] pt-6 max-w-lg">
            <div>
              <div className="font-mono-tabular text-xs text-[#737970]">ARTIFACT TYPES</div>
              <div className="mt-1 font-display text-sm font-medium text-[#E8E9E4]">
                URL · Mail · SMS · QR
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-xs text-[#737970]">ENGINE</div>
              <div className="mt-1 font-display text-sm font-medium text-[#E8E9E4]">
                Rust SSRF + Graph
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-xs text-[#737970]">PROVENANCE</div>
              <div className="mt-1 font-display text-sm font-medium text-[#C8D76A]">
                Verified vs. Inferred
              </div>
            </div>
          </div>
        </div>

        {/* Right Custom Forensic Investigation Board (Pointer-Reactive SVG) */}
        <div className="lg:col-span-6">
          <div className="border border-[#343832] bg-[#171916] p-3 sm:p-4">
            <div className="flex items-center justify-between border-b border-[#343832] pb-2.5 text-[11px] font-mono-tabular text-[#737970]">
              <span>CASE BOARD · CORRELATION TOPOLOGY</span>
              <span className="text-[#C8D76A]">5 LINKED ARTIFACTS</span>
            </div>

            <motion.div
              style={prefersReduced ? undefined : { x: sx, y: sy }}
              className="mt-2 bg-[#101110] border border-[#343832]"
            >
              <svg
                viewBox="0 0 640 420"
                className="w-full h-auto"
                role="img"
                aria-label="Forensic investigation board linking identity, domain, message fragment, and payment URI"
              >
                {/* Coordinate Hairlines */}
                <line x1="0" y1="210" x2="640" y2="210" stroke="#20231F" strokeWidth="1" />
                <line x1="320" y1="0" x2="320" y2="420" stroke="#20231F" strokeWidth="1" />

                {/* Connecting Lines */}
                <motion.line
                  x1="150"
                  y1="100"
                  x2="320"
                  y2="210"
                  stroke="#7896AE"
                  strokeWidth="1.4"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.8, delay: 0.2 }}
                />
                <motion.line
                  x1="500"
                  y1="95"
                  x2="320"
                  y2="210"
                  stroke="#D4A05C"
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.8, delay: 0.35 }}
                />
                <motion.line
                  x1="320"
                  y1="210"
                  x2="160"
                  y2="330"
                  stroke="#C8D76A"
                  strokeWidth="1.4"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.8, delay: 0.45 }}
                />
                <motion.line
                  x1="320"
                  y1="210"
                  x2="500"
                  y2="325"
                  stroke="#D85D55"
                  strokeWidth="1.6"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.8, delay: 0.55 }}
                />

                {/* Central Digital Identity Node */}
                <g transform="translate(215, 174)">
                  <rect
                    width="210"
                    height="72"
                    rx="3"
                    fill="#20231F"
                    stroke="#C8D76A"
                    strokeWidth="1.5"
                  />
                  <text
                    x="12"
                    y="22"
                    fill="#C8D76A"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    IDENTITY · CENTRAL NODE
                  </text>
                  <text
                    x="12"
                    y="42"
                    fill="#E8E9E4"
                    fontSize="12"
                    fontWeight="600"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    hr-desk@portal-verify.example
                  </text>
                  <text
                    x="12"
                    y="58"
                    fill="#A1A59D"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    REPLY-TO MISMATCH · CONF 92%
                  </text>
                </g>

                {/* Top-Left Message Fragment */}
                <g transform="translate(24, 48)">
                  <rect
                    width="196"
                    height="64"
                    rx="3"
                    fill="#171916"
                    stroke="#343832"
                    strokeWidth="1"
                  />
                  <text
                    x="10"
                    y="20"
                    fill="#7896AE"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    SMS · URGENCY FRAGMENT
                  </text>
                  <text
                    x="10"
                    y="38"
                    fill="#E8E9E4"
                    fontSize="11"
                    fontFamily="Inter, sans-serif"
                  >
                    &quot;Confirm KYC within 24 hrs&quot;
                  </text>
                  <text
                    x="10"
                    y="53"
                    fill="#737970"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    RULE: urgency_pressure
                  </text>
                </g>

                {/* Top-Right Domain Node */}
                <g transform="translate(414, 48)">
                  <rect
                    width="202"
                    height="64"
                    rx="3"
                    fill="#171916"
                    stroke="#D4A05C"
                    strokeWidth="1"
                  />
                  <text
                    x="10"
                    y="20"
                    fill="#D4A05C"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    DOMAIN · RDAP AGE 9D
                  </text>
                  <text
                    x="10"
                    y="38"
                    fill="#E8E9E4"
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    portal-verify.example
                  </text>
                  <text
                    x="10"
                    y="53"
                    fill="#737970"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    IMPERSONATES (INFERRED)
                  </text>
                </g>

                {/* Bottom-Left TLS / Redirect */}
                <g transform="translate(24, 304)">
                  <rect
                    width="202"
                    height="64"
                    rx="3"
                    fill="#171916"
                    stroke="#343832"
                    strokeWidth="1"
                  />
                  <text
                    x="10"
                    y="20"
                    fill="#C8D76A"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    REDIRECT · HOP 2/2
                  </text>
                  <text
                    x="10"
                    y="38"
                    fill="#E8E9E4"
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    /onboarding/deposit
                  </text>
                  <text
                    x="10"
                    y="53"
                    fill="#737970"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    TLS ≠ LEGITIMACY
                  </text>
                </g>

                {/* Bottom-Right Payment URI */}
                <g transform="translate(410, 304)">
                  <rect
                    width="206"
                    height="64"
                    rx="3"
                    fill="#171916"
                    stroke="#D85D55"
                    strokeWidth="1.2"
                  />
                  <text
                    x="10"
                    y="20"
                    fill="#D85D55"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    QR DECODED · PAYMENT URI
                  </text>
                  <text
                    x="10"
                    y="38"
                    fill="#E8E9E4"
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    upi://pay?pa=desk@bank
                  </text>
                  <text
                    x="10"
                    y="53"
                    fill="#A1A59D"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    ADVANCE FEE SOLICITATION
                  </text>
                </g>
              </svg>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProblemScrollSection() {
  const containerRef = useRef(null);
  const [activeStage, setActiveStage] = useState(0);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start center', 'end center'],
  });

  // Update active narrative step cleanly during scroll
  scrollYProgress.on('change', (latest) => {
    const idx = Math.min(4, Math.max(0, Math.floor(latest * 5)));
    if (idx !== activeStage) {
      setActiveStage(idx);
    }
  });

  const current = PROBLEM_STAGES[activeStage];

  return (
    <section
      id="investigations-narrative"
      ref={containerRef}
      className="border-b border-[#343832] bg-[#171916] py-20 lg:py-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 lg:px-8">
        <div className="max-w-3xl">
          <TechnicalLabel>02 · ANATOMY OF SOCIAL ENGINEERING</TechnicalLabel>
          <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E9E4] sm:text-4xl lg:text-[42px] [text-wrap:balance]">
            The attack rarely starts where the damage happens.
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left Sequential Narrative */}
          <div className="lg:col-span-6 space-y-4">
            {PROBLEM_STAGES.map((stage, idx) => {
              const isActive = idx === activeStage;
              return (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className={`block w-full text-left border px-5 py-4 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#C8D76A] bg-[#20231F]'
                      : 'border-[#343832] bg-[#101110] hover:border-[#737970]'
                  }`}
                >
                  <div className="flex items-baseline gap-4">
                    <span
                      className={`font-mono-tabular text-xs font-semibold ${
                        isActive ? 'text-[#C8D76A]' : 'text-[#737970]'
                      }`}
                    >
                      {stage.step}
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-medium text-[#E8E9E4]">
                        {stage.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#A1A59D]">{stage.detail}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Sticky Forensic Evidence Dossier */}
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="border border-[#343832] bg-[#101110] p-6">
              <div className="flex items-center justify-between border-b border-[#343832] pb-3">
                <span
                  className="font-mono-tabular text-xs font-semibold"
                  style={{ color: current.accent }}
                >
                  STAGE {current.step} · {current.artifactType}
                </span>
                <span className="font-mono-tabular text-xs text-[#737970]">
                  SEQUENCE {activeStage + 1} / 5
                </span>
              </div>

              <div className="mt-6 space-y-5">
                <div>
                  <div className="font-mono-tabular text-[11px] text-[#737970]">
                    OBSERVED ARTIFACT EXCERPT
                  </div>
                  <div className="mt-2 border border-[#343832] bg-[#171916] p-4 font-mono-tabular text-sm text-[#E8E9E4]">
                    {current.excerpt}
                  </div>
                </div>

                <div>
                  <div className="font-mono-tabular text-[11px] text-[#737970]">
                    EXTRACTED SIGNAL
                  </div>
                  <div className="mt-1.5 text-sm font-medium text-[#C8D76A]">
                    {current.signal}
                  </div>
                </div>

                {/* Progress Sequence Bar */}
                <div className="pt-2">
                  <div className="grid grid-cols-5 gap-1.5">
                    {PROBLEM_STAGES.map((st, idx) => (
                      <div
                        key={st.step}
                        className="h-1"
                        style={{
                          backgroundColor: idx <= activeStage ? current.accent : '#343832',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function DifferenceScrollSection() {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 75%', 'center 45%'],
  });
  const lineProgress = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section ref={ref} className="border-b border-[#343832] bg-[#101110] py-20 lg:py-28">
      <div className="mx-auto max-w-[1360px] px-5 lg:px-8">
        <div className="max-w-3xl">
          <TechnicalLabel>03 · CORRELATION OVER ISOLATION</TechnicalLabel>
          <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E9E4] sm:text-4xl lg:text-[42px] [text-wrap:balance]">
            One suspicious message is only part of the story.
          </h2>
          <p className="mt-3 text-base text-[#A1A59D]">
            Single-item scanners treat every link and text as unrelated noise. TRUSTGAP extracts
            shared domains, handles, and payment URIs across artifacts to expose the full attack
            sequence.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Independent Evidence Items */}
          <div className="lg:col-span-5 border border-[#343832] bg-[#171916] p-6">
            <div className="font-mono-tabular text-xs text-[#737970]">
              ISOLATED ANALYSIS · UNCONNECTED
            </div>
            <div className="mt-5 space-y-3">
              {[
                { kind: 'SMS', text: 'Recruiter outreach · Indeterminate alone' },
                { kind: 'URL', text: 'portal-verify.example · Valid TLS cert' },
                { kind: 'EML', text: 'Onboarding form · Generic wording' },
                { kind: 'QR', text: 'Deposit image · Unresolved destination' },
              ].map((item) => (
                <div
                  key={item.kind}
                  className="flex items-center justify-between border border-[#343832] bg-[#101110] px-4 py-3 text-xs"
                >
                  <span className="font-mono-tabular text-[#A1A59D]">{item.kind}</span>
                  <span className="text-[#737970]">{item.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Connected Investigation Graph with SVG Line Drawing */}
          <div className="lg:col-span-7 border border-[#343832] bg-[#171916] p-6">
            <div className="flex items-center justify-between font-mono-tabular text-xs">
              <span className="text-[#C8D76A]">CONNECTED INVESTIGATION GRAPH</span>
              <span className="text-[#737970]">SOLID: VERIFIED · DASHED: INFERRED</span>
            </div>

            <div className="mt-4 bg-[#101110] border border-[#343832] p-2">
              <svg
                viewBox="0 0 600 260"
                className="w-full h-auto"
                role="img"
                aria-label="Isolated evidence items connecting into a single attack chain graph"
              >
                <motion.line
                  x1="135"
                  y1="65"
                  x2="260"
                  y2="130"
                  stroke="#7896AE"
                  strokeWidth="1.6"
                  style={prefersReduced ? undefined : { pathLength: lineProgress }}
                />
                <motion.line
                  x1="135"
                  y1="195"
                  x2="260"
                  y2="130"
                  stroke="#C8D76A"
                  strokeWidth="1.6"
                  style={prefersReduced ? undefined : { pathLength: lineProgress }}
                />
                <motion.line
                  x1="360"
                  y1="130"
                  x2="455"
                  y2="75"
                  stroke="#D4A05C"
                  strokeWidth="1.6"
                  strokeDasharray="5 4"
                  style={prefersReduced ? undefined : { pathLength: lineProgress }}
                />
                <motion.line
                  x1="360"
                  y1="130"
                  x2="455"
                  y2="185"
                  stroke="#D85D55"
                  strokeWidth="1.8"
                  style={prefersReduced ? undefined : { pathLength: lineProgress }}
                />

                {[
                  { x: 20, y: 40, w: 125, h: 48, tag: 'SMS', label: 'Recruiter Lure', stroke: '#7896AE' },
                  { x: 20, y: 170, w: 125, h: 48, tag: 'EMAIL', label: 'Header Diff', stroke: '#C8D76A' },
                  { x: 235, y: 104, w: 140, h: 52, tag: 'DOMAIN', label: 'portal-verify.ex', stroke: '#C8D76A' },
                  { x: 445, y: 48, w: 135, h: 48, tag: 'BRAND', label: 'Impersonation', stroke: '#D4A05C' },
                  { x: 445, y: 160, w: 135, h: 48, tag: 'PAYMENT', label: 'UPI Request', stroke: '#D85D55' },
                ].map((n) => (
                  <g key={n.tag} transform={`translate(${n.x}, ${n.y})`}>
                    <rect
                      width={n.w}
                      height={n.h}
                      rx="3"
                      fill="#171916"
                      stroke={n.stroke}
                      strokeWidth="1.2"
                    />
                    <text
                      x="10"
                      y="18"
                      fill={n.stroke}
                      fontSize="9"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {n.tag}
                    </text>
                    <text
                      x="10"
                      y="36"
                      fill="#E8E9E4"
                      fontSize="11"
                      fontFamily="Space Grotesk, sans-serif"
                    >
                      {n.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
