import { useMemo, useState } from 'react';
import { GitBranch, Info, ZoomIn, ZoomOut } from 'lucide-react';

const NODE_COLORS = {
  message: '#3B82F6',
  email: '#3B82F6',
  url: '#F59E0B',
  domain: '#D97706',
  ip_address: '#94A3B8',
  qr_code: '#8B5CF6',
  payment_uri: '#DC2626',
  brand: '#EF4444',
  document: '#64748B',
  screenshot: '#64748B',
  message_pattern: '#F59E0B',
};

export default function AttackChainCanvas({ graph }) {
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [zoom, setZoom] = useState(1);

  const layout = useMemo(() => {
    const nodes = graph?.nodes || [];
    const edges = graph?.edges || [];
    if (nodes.length === 0) return { positioned: [], edges: [] };

    // Deterministic layered layout: Evidence artifacts on left -> URLs/Domains middle -> Targets/Payments right
    const laneForType = (t) => {
      if (['message', 'email', 'screenshot', 'document', 'qr_code'].includes(t)) return 0;
      if (['url', 'domain', 'message_pattern'].includes(t)) return 1;
      return 2;
    };

    const lanes = [[], [], []];
    nodes.forEach((n) => {
      lanes[laneForType(n.node_type)].push(n);
    });

    const positioned = [];
    const coordMap = new Map();
    const laneX = [140, 440, 740];

    lanes.forEach((laneNodes, laneIdx) => {
      const startY = 85;
      const stepY = 96;
      laneNodes.forEach((node, idx) => {
        const x = laneX[laneIdx];
        const y = startY + idx * stepY;
        const item = { ...node, x, y };
        positioned.push(item);
        coordMap.set(node.id, item);
      });
    });

    const resolvedEdges = edges
      .map((e) => {
        const src = coordMap.get(e.source_id);
        const dst = coordMap.get(e.target_id);
        if (!src || !dst) return null;
        return { ...e, src, dst };
      })
      .filter(Boolean);

    return {
      positioned,
      edges: resolvedEdges,
      height: Math.max(360, ...lanes.map((l) => 120 + l.length * 96)),
    };
  }, [graph]);

  const selectedNode = layout.positioned.find((n) => n.id === selectedNodeId) || null;
  const selectedEdge = layout.edges.find((e) => e.id === selectedEdgeId) || null;

  if (!graph || layout.positioned.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-[#131C2E] px-6 py-16 text-center">
        <GitBranch className="mb-3 h-8 w-8 text-slate-500" aria-hidden="true" />
        <h3 className="text-base font-semibold text-slate-200">No Attack Chain Nodes Yet</h3>
        <p className="mt-1 max-w-md text-sm text-slate-400">
          Submit a URL, message, document, or QR artifact to extract indicators and reconstruct
          relationships.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="xl:col-span-8 rounded-lg border border-slate-800 bg-[#131C2E] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="font-medium text-slate-200">Attack Chain Graph</span>
            <span aria-hidden="true">·</span>
            <span>Solid line: Verified link</span>
            <span aria-hidden="true">·</span>
            <span>Dashed line: Inferred association</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              className="rounded border border-slate-700 bg-[#182338] p-1.5 text-slate-300 hover:bg-slate-700"
              aria-label="Zoom out graph"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-tabular w-12 text-center text-xs text-slate-400">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              className="rounded border border-slate-700 bg-[#182338] p-1.5 text-slate-300 hover:bg-slate-700"
              aria-label="Zoom in graph"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-auto bg-[#0B1120] p-2">
          <svg
            viewBox={`0 0 900 ${layout.height}`}
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
            className="w-full min-w-[680px] transition-transform duration-150"
            role="img"
            aria-label="Reconstructed attack chain graph"
          >
            <defs>
              <marker
                id="tg-arrow-verified"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 Z" fill="#60A5FA" />
              </marker>
              <marker
                id="tg-arrow-inferred"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 Z" fill="#F59E0B" />
              </marker>
            </defs>

            {layout.edges.map((edge) => {
              const isSelected = selectedEdgeId === edge.id;
              const strokeColor = edge.is_inferred ? '#F59E0B' : '#60A5FA';
              const midX = (edge.src.x + edge.dst.x) / 2;
              const midY = (edge.src.y + edge.dst.y) / 2;
              return (
                <g
                  key={edge.id}
                  onClick={() => {
                    setSelectedEdgeId(edge.id);
                    setSelectedNodeId(null);
                  }}
                  className="cursor-pointer"
                >
                  <line
                    x1={edge.src.x + 84}
                    y1={edge.src.y}
                    x2={edge.dst.x - 88}
                    y2={edge.dst.y}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2.8 : 1.7}
                    strokeDasharray={edge.is_inferred ? '6 4' : undefined}
                    markerEnd={
                      edge.is_inferred ? 'url(#tg-arrow-inferred)' : 'url(#tg-arrow-verified)'
                    }
                    opacity={isSelected ? 1 : 0.78}
                  />
                  <rect
                    x={midX - 64}
                    y={midY - 12}
                    width="128"
                    height="20"
                    rx="4"
                    fill="#131C2E"
                    stroke={isSelected ? strokeColor : 'rgba(148,163,184,0.22)'}
                  />
                  <text
                    x={midX}
                    y={midY + 2}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {edge.relationship_type}
                  </text>
                </g>
              );
            })}

            {layout.positioned.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const accent = NODE_COLORS[node.node_type] || '#64748B';
              const displayLabel =
                node.label.length > 24 ? `${node.label.slice(0, 22)}...` : node.label;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x - 84}, ${node.y - 26})`}
                  onClick={() => {
                    setSelectedNodeId(node.id);
                    setSelectedEdgeId(null);
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    width="168"
                    height="52"
                    rx="7"
                    fill={isSelected ? '#1E293B' : '#131C2E'}
                    stroke={isSelected ? '#3B82F6' : accent}
                    strokeWidth={isSelected ? 2 : 1.2}
                  />
                  <text
                    x="12"
                    y="19"
                    fill="#94A3B8"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.node_type.replace('_', ' ')}
                  </text>
                  <text
                    x="12"
                    y="37"
                    fill="#F1F5F9"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="DM Sans, sans-serif"
                  >
                    {displayLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="xl:col-span-4 rounded-lg border border-slate-800 bg-[#131C2E] p-4">
        <h4 className="text-sm font-semibold text-slate-100">Relationship &amp; Node Inspector</h4>
        <p className="mt-1 text-xs text-slate-400">
          Select any node or connecting edge in the graph to examine provenance and confidence.
        </p>

        {selectedEdge ? (
          <div className="mt-4 space-y-3 border-t border-slate-800 pt-4 text-sm">
            <div className="font-mono-tabular text-xs text-blue-400">
              {selectedEdge.relationship_type}
            </div>
            <div className="text-xs text-slate-300">
              Basis: {selectedEdge.is_inferred ? 'Inferred Association' : 'Verified Extraction'} ·{' '}
              Confidence {Math.round((selectedEdge.confidence || 0) * 100)}%
            </div>
            <p className="text-sm leading-relaxed text-slate-300">{selectedEdge.rationale}</p>
          </div>
        ) : selectedNode ? (
          <div className="mt-4 space-y-3 border-t border-slate-800 pt-4 text-sm">
            <div className="font-mono-tabular text-xs text-slate-400">
              {selectedNode.node_type} · {selectedNode.is_verified ? 'Verified' : 'Inferred'}
            </div>
            <div className="break-all font-mono-tabular text-sm text-slate-100">
              {selectedNode.label}
            </div>
            <div className="text-xs text-slate-400">
              Reported severity: <span className="text-slate-200">{selectedNode.severity}</span>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-2 border-t border-slate-800 pt-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Info className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Reconstructed Attack Sequences</span>
            </div>
            {(graph.reconstructed_sequences || []).length === 0 ? (
              <p className="text-xs text-slate-500">
                Add at least two related evidence items to reconstruct multi-step sequences.
              </p>
            ) : (
              <ul className="space-y-2 text-xs text-slate-300">
                {graph.reconstructed_sequences.map((seq, idx) => (
                  <li
                    key={idx}
                    className="rounded border border-slate-800 bg-[#0B1120] p-2.5 font-mono-tabular leading-relaxed"
                  >
                    {seq.join(' -> ')}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
