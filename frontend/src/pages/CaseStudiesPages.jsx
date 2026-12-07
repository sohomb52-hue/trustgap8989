import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CyberTopographyBackdrop } from '../components/CyberTopographyBackdrop';
import { CASE_DOSSIERS } from '../services/caseDossiersData';
import { RiskSummaryLine } from '../components/RiskBadgeText';
import {
  AsciiSchematic,
  RiskIndicatorBar,
  TechnicalLabel,
  TgButton,
} from '../components/ui';

export function CasesIndexPage({ onOpenCaseStudy, onLaunchCaseWorkspace }) {
  const [filter, setFilter] = useState('all');

  const filtered =
    filter === 'all'
      ? CASE_DOSSIERS
      : CASE_DOSSIERS.filter((item) => item.riskLevel === filter);

  return (
    <main className="relative text-[#E8E9E4] py-16 lg:py-24 overflow-hidden">
      <CyberTopographyBackdrop variant="studio" />

      <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8 space-y-12">
        <div className="border-b border-[#343832] pb-8 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <TechnicalLabel tone="silver">FORENSIC CASE ARCHIVE · RECONSTRUCTED CHAINS</TechnicalLabel>
            <h1 className="mt-3 font-display text-4xl font-bold text-[#E8E9E4] sm:text-5xl [text-wrap:balance]">
              Selected Investigation Dossiers
            </h1>
            <p className="mt-3 text-base text-[#A1A59D]">
              Inspect complete social-engineering attack sequences reconstructed across SMS
              messages, redirect infrastructure, EML headers, and decoded QR payment payloads.
            </p>
          </div>

          <div
            className="flex gap-5 border-b border-[#343832]"
            role="group"
            aria-label="Filter case dossiers by risk level"
          >
            {[
              { id: 'all', label: 'ALL CASES' },
              { id: 'high', label: 'HIGH RISK' },
              { id: 'moderate', label: 'MODERATE RISK' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`pb-2 border-b-2 font-mono-tabular text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                  filter === tab.id
                    ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                    : 'border-transparent text-[#A1A59D] hover:text-[#CFD6D2]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#343832] border-b border-[#343832]">
          {filtered.map((dossier) => (
            <div key={dossier.slug} className="py-10">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center gap-4 font-mono-tabular text-xs">
                    <span className="text-[#C8D76A]">DOSSIER {dossier.index}</span>
                    <span className="text-[#343832]">/</span>
                    <span className="text-[#CFD6D2]">{dossier.category}</span>
                    <span className="text-[#343832]">/</span>
                    <span className="text-[#737970]">{dossier.date}</span>
                  </div>

                  <h2 className="font-display text-2xl font-bold text-[#E8E9E4] sm:text-3xl">
                    {dossier.title}
                  </h2>

                  <p className="text-sm leading-relaxed text-[#A1A59D]">{dossier.summary}</p>

                  <RiskSummaryLine
                    level={dossier.riskLevel}
                    score={dossier.riskScore}
                    confidence={dossier.confidence / 100}
                  />

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <TgButton
                      variant="primary"
                      size="sm"
                      glyph="->"
                      onClick={() => onOpenCaseStudy(dossier.slug)}
                    >
                      Inspect Full Dossier
                    </TgButton>
                    <TgButton
                      variant="silver"
                      size="sm"
                      glyph="::"
                      onClick={() => onLaunchCaseWorkspace(dossier.sandboxCaseId)}
                    >
                      Open in Graph Workspace
                    </TgButton>
                  </div>
                </div>

                <div className="lg:col-span-5 lg:border-l lg:border-[#343832] lg:pl-8">
                  <AsciiSchematic
                    caption={`TOPOLOGY TRACE · ${dossier.artifactTypes.join(' · ').toUpperCase()}`}
                    lines={dossier.asciiTrace.map((line, i) => ({
                      text: line,
                      toneClass:
                        i === 1
                          ? 'text-[#C8D76A]'
                          : i === 5
                            ? 'text-[#CFD6D2]'
                            : 'text-[#A1A59D]',
                    }))}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export function CaseStudyDetailPage({
  slug,
  onBackToCases,
  onSelectCaseStudy,
  onLaunchCaseWorkspace,
}) {
  const prefersReduced = useReducedMotion();
  const dossier = CASE_DOSSIERS.find((item) => item.slug === slug) || CASE_DOSSIERS[0];
  const [selectedNode, setSelectedNode] = useState(dossier.graphNodes[0]);

  const currentIdx = CASE_DOSSIERS.findIndex((item) => item.slug === dossier.slug);
  const nextDossier = CASE_DOSSIERS[(currentIdx + 1) % CASE_DOSSIERS.length];

  return (
    <main className="relative text-[#E8E9E4] py-14 lg:py-20 overflow-hidden">
      <CyberTopographyBackdrop variant="studio" />

      <div className="relative z-10 mx-auto max-w-[1360px] px-5 lg:px-8 space-y-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#343832] pb-6">
          <button
            type="button"
            onClick={onBackToCases}
            className="font-mono-tabular text-xs text-[#A1A59D] hover:text-[#CFD6D2] transition-colors cursor-pointer"
          >
            &lt;- BACK TO CASE DOSSIERS
          </button>

          <TgButton
            variant="primary"
            size="sm"
            glyph="->"
            onClick={() => onLaunchCaseWorkspace(dossier.sandboxCaseId)}
          >
            Open in Investigation Graph
          </TgButton>
        </div>

        {/* Hero Monograph Title & Open Telemetry Strip */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-xs">
            <span className="text-[#C8D76A]">CASE DOSSIER {dossier.index}</span>
            <span className="text-[#343832]">/</span>
            <span className="text-[#CFD6D2]">{dossier.category}</span>
          </div>

          <h1 className="max-w-4xl font-display text-3xl font-bold tracking-tight text-[#E8E9E4] sm:text-5xl [text-wrap:balance]">
            {dossier.title}
          </h1>

          <p className="max-w-3xl text-base leading-relaxed text-[#A1A59D] sm:text-lg">
            {dossier.overview}
          </p>

          <div className="grid grid-cols-1 gap-6 border-y border-[#343832] py-6 sm:grid-cols-4">
            <div>
              <TechnicalLabel>RISK SCORE</TechnicalLabel>
              <div className="mt-1 font-display text-2xl font-bold text-[#D4A05C]">
                {dossier.riskScore.toFixed(1)} / 100
              </div>
            </div>
            <div>
              <TechnicalLabel>ANALYTICAL CONFIDENCE</TechnicalLabel>
              <div className="mt-1 font-display text-2xl font-bold text-[#C8D76A]">
                {dossier.confidence}%
              </div>
            </div>
            <div>
              <TechnicalLabel>ARTIFACT CHANNELS</TechnicalLabel>
              <div className="mt-1 font-mono-tabular text-sm text-[#CFD6D2]">
                {dossier.artifactTypes.map((t) => t.toUpperCase()).join(' · ')}
              </div>
            </div>
            <div>
              <TechnicalLabel>LOGGED DATE</TechnicalLabel>
              <div className="mt-1 font-mono-tabular text-sm text-[#E8E9E4]">{dossier.date}</div>
            </div>
          </div>
        </section>

        {/* Interactive Attack Chain Graph + Unboxed Inspector */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-3 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
              <span className="text-[#CFD6D2]">INTERACTIVE ATTACK CHAIN TOPOLOGY</span>
              <span className="text-[#737970]">SELECT ANY NODE TO INSPECT PROVENANCE</span>
            </div>

            <svg
              viewBox="0 0 840 270"
              className="w-full min-w-[640px] h-auto border-t border-b border-[#343832] bg-[#171916]"
              role="img"
              aria-label={`Attack chain graph for ${dossier.title}`}
            >
              {dossier.graphEdges.map((edge, idx) => (
                <motion.line
                  key={idx}
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke={edge.color}
                  strokeWidth="1.6"
                  strokeDasharray={edge.dashed ? '5 4' : undefined}
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                />
              ))}

              {dossier.graphNodes.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => setSelectedNode(node)}
                    className="cursor-pointer"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedNode(node);
                      }
                    }}
                  >
                    <rect
                      width="160"
                      height="52"
                      rx="2"
                      fill={isSelected ? '#20231F' : '#101110'}
                      stroke={isSelected ? '#CFD6D2' : node.color}
                      strokeWidth={isSelected ? 2 : 1.1}
                    />
                    <text
                      x="10"
                      y="18"
                      fill={node.color}
                      fontSize="8.5"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {node.type}
                    </text>
                    <text
                      x="10"
                      y="36"
                      fill="#E8E9E4"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="Syne, sans-serif"
                    >
                      {node.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-[#343832] lg:pl-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <TechnicalLabel tone="citron">SELECTED NODE INSPECTOR</TechnicalLabel>
              <div className="font-mono-tabular text-xs" style={{ color: selectedNode.color }}>
                {selectedNode.type}
              </div>
              <h2 className="font-display text-xl font-bold text-[#E8E9E4]">
                {selectedNode.label}
              </h2>
              <div className="font-mono-tabular text-xs text-[#CFD6D2]">
                {selectedNode.provenance} · CONF {selectedNode.confidence}
              </div>
              <p className="pt-2 text-sm leading-relaxed text-[#A1A59D]">{selectedNode.detail}</p>
            </div>

            <AsciiSchematic
              caption="CLI TRACE"
              lines={dossier.asciiTrace.slice(2, 6)}
            />
          </div>
        </section>

        {/* Six-Dimension Risk Matrix & Unboxed Mitigations */}
        <section className="grid grid-cols-1 gap-10 border-t border-[#343832] pt-10 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5">
            <TechnicalLabel tone="silver">EXPLAINABLE SIX-DIMENSION RISK BREAKDOWN</TechnicalLabel>
            <div className="space-y-4">
              {dossier.riskDimensions.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <RiskIndicatorBar
                    label={cat.category}
                    score={cat.score}
                    status={cat.status}
                    weight={cat.weight}
                  />
                  <p className="text-xs text-[#A1A59D]">{cat.explanation}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-[#343832] lg:pl-8 flex flex-col justify-between space-y-8">
            <div>
              <TechnicalLabel tone="citron">DEFENSIVE COUNTERMEASURES</TechnicalLabel>
              <h3 className="mt-2 font-display text-xl font-bold text-[#E8E9E4]">
                Recommended Investigator Actions
              </h3>
              <ul className="mt-4 space-y-3.5 text-sm text-[#E8E9E4]">
                {dossier.recommendedActions.map((action, idx) => (
                  <li key={idx} className="border-l-2 border-[#C8D76A] pl-3 leading-relaxed">
                    {action}
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[#343832] pt-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <TechnicalLabel>NEXT CASE DOSSIER</TechnicalLabel>
                <div className="mt-1 font-display text-sm font-semibold text-[#CFD6D2]">
                  {nextDossier.index} · {nextDossier.title}
                </div>
              </div>
              <TgButton
                variant="secondary"
                size="sm"
                glyph="->"
                onClick={() => onSelectCaseStudy(nextDossier.slug)}
              >
                Next Case
              </TgButton>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
