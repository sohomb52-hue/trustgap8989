import { useRef, useState } from 'react';
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { TechnicalLabel, TgButton, TgFrame } from '../ui';

const HERO_HEADLINE_WORDS = ['Every', 'scam', 'leaves', 'a', 'trail.'];

const MATRIX_STAGES = [
  {
    id: 'lure',
    tab: '01 LURE',
    nodeTitle: 'INITIAL CONTACT · WHATSAPP / SMS',
    provenance: 'USER-PROVIDED ARTIFACT',
    accent: '#7896AE',
    summary:
      'Extracted urgency deadline ("within 24 hrs") + recruitment pretext pointing outside corporate mail.',
    telemetry: 'RULE: urgency_pressure · fake_job_internship · CONF 94%',
  },
  {
    id: 'infra',
    tab: '02 INFRA',
    nodeTitle: 'LOOKALIKE DOMAIN · RDAP + DNS + TLS',
    provenance: 'VERIFIED EXTRACTION',
    accent: '#D4A05C',
    summary:
      'SSRF-safe fetch pinned public IP 198.51.100.42. RDAP age 9 days; TLS confirms encryption only, not trust.',
    telemetry: 'HOST: careers-portal-verify.example · HOPS: 2 · AGE: 9D',
  },
  {
    id: 'payload',
    tab: '03 PAYLOAD',
    nodeTitle: 'QR MATRIX DECODE · PAYMENT URI',
    provenance: 'VERIFIED EXTRACTION',
    accent: '#D85D55',
    summary:
      'Pure-Rust QR decoder extracted direct advance-fee UPI request URI targeting an unverified handle.',
    telemetry: 'URI: upi://pay?pa=desk@bank&am=1500 · RISK: CRITICAL',
  },
  {
    id: 'chain',
    tab: '04 CHAIN',
    nodeTitle: 'CORRELATED ATTACK TOPOLOGY',
    provenance: 'VERIFIED + INFERRED GRAPH',
    accent: '#C8D76A',
    summary:
      'All three artifacts share domain & phrasing anchors, uniting isolated hints into one scored attack sequence.',
    telemetry: 'CHAIN SCORE: 76.4/100 (HIGH) · ANALYTICAL CONFIDENCE: 86%',
  },
];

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
    asciiTrace: [
      '+--[ CHANNEL: WHATSAPP / SMS ]--------------------------+',
      '| SENDER  : +1-555-0194 (unverified handle)             |',
      '| WINDOW  : 12h artificial deadline                     |',
      '| PATTERN : recruitment_lure + urgency_pressure         |',
      '+-------------------------------------------------------+',
    ],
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
    asciiTrace: [
      '+--[ EML HEADER DIFF ]----------------------------------+',
      '| FROM     : HR Talent <talent@corp-careers.example>    |',
      '| REPLY-TO : desk-onboarding@free-mail.example   [DIFF] |',
      '| DMARC    : FAIL (alignment mismatch)                  |',
      '+-------------------------------------------------------+',
    ],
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
    asciiTrace: [
      '+--[ SSRF-SAFE REDIRECT TRACE ]-------------------------+',
      '| HOP 01 : short.example/r89   -> 302 Found             |',
      '| HOP 02 : portal-verify.ex    -> 200 OK (198.51.100.42)|',
      '| RDAP   : created 9 days ago  -> high risk age signal  |',
      '+-------------------------------------------------------+',
    ],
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
    asciiTrace: [
      '+--[ EXTRACTION TARGETS ]-------------------------------+',
      '| FIELD[0] : national_id_upload  [SENSITIVE PII]        |',
      '| FIELD[1] : otp_verification    [ACCOUNT TAKEOVER]     |',
      '| TRUST    : TLS cert valid -> transport only, not safe |',
      '+-------------------------------------------------------+',
    ],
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
    asciiTrace: [
      '+--[ QR MATRIX DECODE ]---------------------------------+',
      '| PAYLOAD : upi://pay?pa=onboarding-desk@bank&am=1500   |',
      '| EDGE    : REQUESTS_PAYMENT (verified, 98%)            |',
      '| VERDICT : Advance-fee social engineering chain        |',
      '+-------------------------------------------------------+',
    ],
  },
];

export function HeroSection({ onStartInvestigation, onExplorePlatform }) {
  const prefersReduced = useReducedMotion();
  const [activeStageIdx, setActiveStageIdx] = useState(3);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 24 });
  const sy = useSpring(my, { stiffness: 120, damping: 24 });

  const activeMatrix = MATRIX_STAGES[activeStageIdx];

  const handlePointerMove = (e) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mx.set(nx * -8);
    my.set(ny * -8);
  };

  return (
    <section
      id="platform"
      onMouseMove={handlePointerMove}
      className="relative border-b border-[#343832] bg-[#101110] tg-grid-bg overflow-hidden"
    >
      <div className="mx-auto grid min-h-[calc(100vh-58px)] max-w-[1360px] grid-cols-1 items-center gap-10 px-5 py-12 lg:grid-cols-12 lg:px-8 lg:py-16">
        {/* Left Editorial Narrative */}
        <div className="lg:col-span-6 space-y-6">
          <TechnicalLabel tone="silver">
            DIGITAL FORENSICS · SOCIAL-ENGINEERING INTELLIGENCE
          </TechnicalLabel>

          <h1 className="font-display text-4xl font-semibold tracking-tight text-[#E8E9E4] sm:text-5xl lg:text-[60px] lg:leading-[1.04] [text-wrap:balance]">
            {HERO_HEADLINE_WORDS.map((word, idx) => (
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
            transition={{ duration: 0.4, delay: 0.28 }}
            className="max-w-xl text-base leading-relaxed text-[#A1A59D] sm:text-[17px]"
          >
            Investigate suspicious URLs, messages, emails, documents, and QR artifacts inside one
            correlation workspace. Connect hidden indicators before fraud reaches the target.
          </motion.p>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.38 }}
            className="flex flex-wrap items-center gap-3.5 pt-2"
          >
            <TgButton variant="primary" size="lg" glyph="->" onClick={onStartInvestigation}>
              Start an Investigation
            </TgButton>
            <TgButton variant="silver" size="lg" glyph="::" onClick={onExplorePlatform}>
              Explore Anatomy
            </TgButton>
          </motion.div>

          {/* Titanium Silver Architectural Spec Strip */}
          <div className="grid grid-cols-3 gap-4 border-t border-[#CFD6D2]/25 pt-6 max-w-lg">
            <div>
              <div className="font-mono-tabular text-[11px] text-[#737970]">ARTIFACTS</div>
              <div className="mt-1 font-display text-sm font-medium text-[#CFD6D2]">
                URL · EML · SMS · QR
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-[11px] text-[#737970]">CORE ENGINE</div>
              <div className="mt-1 font-display text-sm font-medium text-[#CFD6D2]">
                Rust SSRF + Graph
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-[11px] text-[#737970]">PROVENANCE</div>
              <div className="mt-1 font-display text-sm font-medium text-[#C8D76A]">
                Verified vs. Inferred
              </div>
            </div>
          </div>
        </div>

        {/* Right Interactive Cybersecurity ASCII Matrix */}
        <div className="lg:col-span-6">
          <TgFrame tone="default" className="p-4 sm:p-5">
            {/* Matrix Top Bar + Interactive Stage Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343832] pb-3">
              <div className="font-mono-tabular text-[11px] tracking-[0.06em] text-[#CFD6D2]">
                ATTACK CHAIN ASCII MATRIX
              </div>
              <div
                className="flex flex-wrap gap-1 border border-[#343832] bg-[#101110] p-0.5"
                role="tablist"
                aria-label="Inspect attack chain stage"
              >
                {MATRIX_STAGES.map((st, idx) => {
                  const selected = idx === activeStageIdx;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveStageIdx(idx)}
                      className={`px-2 py-1 font-mono-tabular text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#CFD6D2] text-[#101110] font-semibold'
                          : 'text-[#A1A59D] hover:text-[#E8E9E4]'
                      }`}
                    >
                      {st.tab}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive ASCII Schematic Viewport */}
            <motion.div
              style={prefersReduced ? undefined : { x: sx, y: sy }}
              className="mt-3 border border-[#343832] bg-[#101110] p-4 overflow-x-auto"
            >
              <div className="tg-ascii-surface min-w-[490px] text-[11.5px] sm:text-xs select-none">
                <div className="text-[#737970]">
                  {`┌────────────────────────────────────────────────────────────────┐`}
                </div>
                <div className="text-[#CFD6D2]">
                  {`│  TRUSTGAP CORRELATION TOPOLOGY        CHAIN: 5 NODES / 4 HOPS  │`}
                </div>
                <div className="text-[#343832]">
                  {`├────────────────────────────────────────────────────────────────┤`}
                </div>

                {/* Row 1: Node 01 -> Node 02 */}
                <div className="flex items-center whitespace-pre">
                  <span className="text-[#343832]">{`│  `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(0)}
                    className={`cursor-pointer text-left transition-colors ${
                      activeStageIdx === 0 || activeStageIdx === 3
                        ? 'text-[#7896AE] font-semibold'
                        : 'text-[#737970] hover:text-[#CFD6D2]'
                    }`}
                  >
                    {`┌──────────────────────┐`}
                  </button>
                  <span className="text-[#343832]">{`        `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(1)}
                    className={`cursor-pointer text-left transition-colors ${
                      activeStageIdx === 1 || activeStageIdx === 3
                        ? 'text-[#D4A05C] font-semibold'
                        : 'text-[#737970] hover:text-[#CFD6D2]'
                    }`}
                  >
                    {`┌──────────────────────────┐`}
                  </button>
                  <span className="text-[#343832]">{`  │`}</span>
                </div>

                <div className="flex items-center whitespace-pre">
                  <span className="text-[#343832]">{`│  `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(0)}
                    className={`cursor-pointer text-left transition-colors ${
                      activeStageIdx === 0 || activeStageIdx === 3
                        ? 'text-[#E8E9E4]'
                        : 'text-[#737970] hover:text-[#CFD6D2]'
                    }`}
                  >
                    {`│ [01] WHATSAPP LURE   │`}
                  </button>
                  <span
                    className={
                      activeStageIdx === 0 || activeStageIdx === 3
                        ? 'text-[#C8D76A]'
                        : 'text-[#343832]'
                    }
                  >
                    {`──CONTAINS──▶`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(1)}
                    className={`cursor-pointer text-left transition-colors ${
                      activeStageIdx === 1 || activeStageIdx === 3
                        ? 'text-[#E8E9E4]'
                        : 'text-[#737970] hover:text-[#CFD6D2]'
                    }`}
                  >
                    {`│ [02] portal-verify.ex    │`}
                  </button>
                  <span className="text-[#343832]">{`  │`}</span>
                </div>

                <div className="flex items-center whitespace-pre">
                  <span className="text-[#343832]">{`│  `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(0)}
                    className={`cursor-pointer text-left ${
                      activeStageIdx === 0 || activeStageIdx === 3
                        ? 'text-[#7896AE]'
                        : 'text-[#737970]'
                    }`}
                  >
                    {`│ rule: urgency_24h    │`}
                  </button>
                  <span className="text-[#343832]">{`  `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(1)}
                    className={`cursor-pointer text-left ${
                      activeStageIdx === 1 || activeStageIdx === 3
                        ? 'text-[#D4A05C]'
                        : 'text-[#737970]'
                    }`}
                  >
                    {`│ rdap: 9d │ ip: .100.42   │`}
                  </button>
                  <span className="text-[#343832]">{`  │`}</span>
                </div>

                <div className="flex items-center whitespace-pre">
                  <span className="text-[#343832]">{`│  `}</span>
                  <span
                    className={
                      activeStageIdx === 0 || activeStageIdx === 3
                        ? 'text-[#7896AE]'
                        : 'text-[#737970]'
                    }
                  >
                    {`└──────────┬───────────┘`}
                  </span>
                  <span className="text-[#343832]">{`        `}</span>
                  <span
                    className={
                      activeStageIdx === 1 || activeStageIdx === 3
                        ? 'text-[#D4A05C]'
                        : 'text-[#737970]'
                    }
                  >
                    {`└────────────┬─────────────┘`}
                  </span>
                  <span className="text-[#343832]">{`  │`}</span>
                </div>

                {/* Vertical Connectors */}
                <div className="whitespace-pre">
                  <span className="text-[#343832]">{`│             `}</span>
                  <span
                    className={
                      activeStageIdx === 3 ? 'text-[#C8D76A]' : 'text-[#343832]'
                    }
                  >
                    {`│`}
                  </span>
                  <span className="text-[#A1A59D]">{`  [EMAIL DIFF]       `}</span>
                  <span
                    className={
                      activeStageIdx === 2 || activeStageIdx === 3
                        ? 'text-[#D4A05C]'
                        : 'text-[#343832]'
                    }
                  >
                    {`▼`}
                  </span>
                  <span className="text-[#A1A59D]">{`  [REDIRECT HOP 2/2]       `}</span>
                  <span className="text-[#343832]">{`│`}</span>
                </div>

                {/* Row 2: Brand Impersonation -> QR Payment URI */}
                <div className="flex items-center whitespace-pre">
                  <span className="text-[#343832]">{`│  `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(3)}
                    className={`cursor-pointer text-left transition-colors ${
                      activeStageIdx === 3
                        ? 'text-[#C8D76A] font-semibold'
                        : 'text-[#737970] hover:text-[#CFD6D2]'
                    }`}
                  >
                    {`┌──────────────────────┐`}
                  </button>
                  <span className="text-[#343832]">{`        `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(2)}
                    className={`cursor-pointer text-left transition-colors ${
                      activeStageIdx === 2 || activeStageIdx === 3
                        ? 'text-[#D85D55] font-semibold'
                        : 'text-[#737970] hover:text-[#CFD6D2]'
                    }`}
                  >
                    {`┌──────────────────────────┐`}
                  </button>
                  <span className="text-[#343832]">{`  │`}</span>
                </div>

                <div className="flex items-center whitespace-pre">
                  <span className="text-[#343832]">{`│  `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(3)}
                    className={`cursor-pointer text-left ${
                      activeStageIdx === 3
                        ? 'text-[#E8E9E4]'
                        : 'text-[#737970] hover:text-[#CFD6D2]'
                    }`}
                  >
                    {`│ [04] CHAIN VERDICT   │`}
                  </button>
                  <span
                    className={
                      activeStageIdx === 2 || activeStageIdx === 3
                        ? 'text-[#D85D55]'
                        : 'text-[#343832]'
                    }
                  >
                    {`◀┈INFERRED┈`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(2)}
                    className={`cursor-pointer text-left ${
                      activeStageIdx === 2 || activeStageIdx === 3
                        ? 'text-[#E8E9E4]'
                        : 'text-[#737970] hover:text-[#CFD6D2]'
                    }`}
                  >
                    {`│ [03] QR PAYMENT URI      │`}
                  </button>
                  <span className="text-[#343832]">{`  │`}</span>
                </div>

                <div className="flex items-center whitespace-pre">
                  <span className="text-[#343832]">{`│  `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(3)}
                    className={`cursor-pointer text-left ${
                      activeStageIdx === 3 ? 'text-[#C8D76A]' : 'text-[#737970]'
                    }`}
                  >
                    {`│ risk: 76.4 · conf:86%│`}
                  </button>
                  <span className="text-[#343832]">{`          `}</span>
                  <button
                    type="button"
                    onClick={() => setActiveStageIdx(2)}
                    className={`cursor-pointer text-left ${
                      activeStageIdx === 2 || activeStageIdx === 3
                        ? 'text-[#D85D55]'
                        : 'text-[#737970]'
                    }`}
                  >
                    {`│ upi://pay?pa=desk@bank   │`}
                  </button>
                  <span className="text-[#343832]">{`  │`}</span>
                </div>

                <div className="flex items-center whitespace-pre">
                  <span className="text-[#343832]">{`│  `}</span>
                  <span className={activeStageIdx === 3 ? 'text-[#C8D76A]' : 'text-[#737970]'}>
                    {`└──────────────────────┘`}
                  </span>
                  <span className="text-[#343832]">{`        `}</span>
                  <span
                    className={
                      activeStageIdx === 2 || activeStageIdx === 3
                        ? 'text-[#D85D55]'
                        : 'text-[#737970]'
                    }
                  >
                    {`└──────────────────────────┘`}
                  </span>
                  <span className="text-[#343832]">{`  │`}</span>
                </div>

                <div className="text-[#737970]">
                  {`└────────────────────────────────────────────────────────────────┘`}
                </div>
              </div>
            </motion.div>

            {/* Live Stage Readout Footer */}
            <div className="mt-3 border border-[#343832] bg-[#101110] p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                <span style={{ color: activeMatrix.accent }}>{activeMatrix.nodeTitle}</span>
                <span className="text-[#CFD6D2]">{activeMatrix.provenance}</span>
              </div>
              <p className="text-xs leading-relaxed text-[#A1A59D]">{activeMatrix.summary}</p>
              <div className="border-t border-[#343832] pt-1.5 font-mono-tabular text-[11px] text-[#737970]">
                {activeMatrix.telemetry}
              </div>
            </div>
          </TgFrame>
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

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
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
          <TechnicalLabel tone="silver">02 · ANATOMY OF SOCIAL ENGINEERING</TechnicalLabel>
          <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E9E4] sm:text-4xl lg:text-[42px] [text-wrap:balance]">
            The attack rarely starts where the damage happens.
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left Sequential Narrative */}
          <div className="lg:col-span-6 space-y-3.5">
            {PROBLEM_STAGES.map((stage, idx) => {
              const isActive = idx === activeStage;
              return (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className="block w-full text-left cursor-pointer"
                >
                  <TgFrame
                    interactive
                    active={isActive}
                    tone={isActive ? 'elevated' : 'dark'}
                    className="px-5 py-4"
                  >
                    <div className="flex items-baseline gap-4">
                      <span
                        className={`font-mono-tabular text-xs font-semibold ${
                          isActive ? 'text-[#C8D76A]' : 'text-[#CFD6D2]/60'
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
                  </TgFrame>
                </button>
              );
            })}
          </div>

          {/* Right Sticky Forensic Evidence Dossier */}
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <TgFrame tone="dark" className="p-6">
              <div className="flex items-center justify-between border-b border-[#343832] pb-3">
                <span
                  className="font-mono-tabular text-xs font-semibold"
                  style={{ color: current.accent }}
                >
                  STAGE {current.step} · {current.artifactType}
                </span>
                <span className="font-mono-tabular text-xs text-[#CFD6D2]">
                  SEQUENCE {activeStage + 1} / 5
                </span>
              </div>

              <div className="mt-5 space-y-5">
                <div>
                  <div className="font-mono-tabular text-[11px] text-[#737970]">
                    OBSERVED ARTIFACT EXCERPT
                  </div>
                  <div className="mt-2 border border-[#343832] bg-[#171916] p-4 font-mono-tabular text-xs sm:text-sm text-[#E8E9E4]">
                    {current.excerpt}
                  </div>
                </div>

                <div>
                  <div className="font-mono-tabular text-[11px] text-[#737970]">
                    ASCII FORENSIC EXTRACTION
                  </div>
                  <pre className="tg-ascii-surface mt-2 overflow-x-auto border border-[#343832] bg-[#171916] p-3.5 text-[11px] text-[#CFD6D2]">
                    {current.asciiTrace.join('\n')}
                  </pre>
                </div>

                <div>
                  <div className="font-mono-tabular text-[11px] text-[#737970]">
                    EXTRACTED SIGNAL
                  </div>
                  <div className="mt-1.5 text-sm font-medium text-[#C8D76A]">
                    {current.signal}
                  </div>
                </div>

                <div className="pt-1">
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
            </TgFrame>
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
          <TechnicalLabel tone="silver">03 · CORRELATION OVER ISOLATION</TechnicalLabel>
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
          <TgFrame className="lg:col-span-5 p-6">
            <div className="font-mono-tabular text-xs text-[#CFD6D2]">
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
                  <span className="font-mono-tabular text-[#CFD6D2]">{item.kind}</span>
                  <span className="text-[#737970]">{item.text}</span>
                </div>
              ))}
            </div>
          </TgFrame>

          {/* Right: Connected Investigation Graph with SVG Line Drawing */}
          <TgFrame className="lg:col-span-7 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
              <span className="text-[#C8D76A]">CONNECTED INVESTIGATION GRAPH</span>
              <span className="text-[#CFD6D2]">SOLID: VERIFIED · DASHED: INFERRED</span>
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
                  { x: 235, y: 104, w: 140, h: 52, tag: 'DOMAIN', label: 'portal-verify.ex', stroke: '#CFD6D2' },
                  { x: 445, y: 48, w: 135, h: 48, tag: 'BRAND', label: 'Impersonation', stroke: '#D4A05C' },
                  { x: 445, y: 160, w: 135, h: 48, tag: 'PAYMENT', label: 'UPI Request', stroke: '#D85D55' },
                ].map((n) => (
                  <g key={n.tag} transform={`translate(${n.x}, ${n.y})`}>
                    <rect
                      width={n.w}
                      height={n.h}
                      rx="2"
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
                      fontFamily="Syne, sans-serif"
                    >
                      {n.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </TgFrame>
        </div>
      </div>
    </section>
  );
}
