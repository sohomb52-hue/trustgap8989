import { useMemo, useRef, useState } from 'react';
import { GitBranch, Info, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { TechnicalLabel } from './ui';

const CATEGORY_OF = (nodeType) => {
  if (['message', 'email', 'screenshot', 'document', 'qr_code'].includes(nodeType)) return 'artifact';
  if (['url', 'domain', 'ip_address', 'message_pattern'].includes(nodeType)) return 'infrastructure';
  return 'target';
};

const NODE_STYLE = {
  artifact: { stroke: '#7896AE', shape: 'rect', tag: 'ARTIFACT' },
  infrastructure: { stroke: '#D4A05C', shape: 'chamfer', tag: 'INFRASTRUCTURE' },
  target: { stroke: '#D85D55', shape: 'diamond', tag: 'RISK TARGET' },
};

const FILTER_TABS = [
  { id: 'all', label: 'All Nodes' },
  { id: 'artifact', label: 'Artifacts' },
  { id: 'infrastructure', label: 'Infrastructure' },
  { id: 'target', label: 'Targets' },
];

export default function AttackChainCanvas({ graph, onSelectItem, hideInternalInspector = false }) {
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);

  const layout = useMemo(() => {
    const rawNodes = graph?.nodes || [];
    const rawEdges = graph?.edges || [];
    if (rawNodes.length === 0) return { positioned: [], edges: [], height: 360 };

    const visibleNodes =
      categoryFilter === 'all'
        ? rawNodes
        : rawNodes.filter((n) => CATEGORY_OF(n.node_type) === categoryFilter);

    const laneForType = (t) => {
      const cat = CATEGORY_OF(t);
      if (cat === 'artifact') return 0;
      if (cat === 'infrastructure') return 1;
      return 2;
    };

    const lanes = [[], [], []];
    visibleNodes.forEach((n) => {
      lanes[laneForType(n.node_type)].push(n);
    });

    const positioned = [];
    const coordMap = new Map();
    const laneX = [145, 450, 755];

    lanes.forEach((laneNodes, laneIdx) => {
      const startY = 92;
      const stepY = 104;
      laneNodes.forEach((node, idx) => {
        const x = laneX[laneIdx];
        const y = startY + idx * stepY;
        const category = CATEGORY_OF(node.node_type);
        const item = { ...node, category, x, y };
        positioned.push(item);
        coordMap.set(node.id, item);
      });
    });

    const resolvedEdges = rawEdges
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
      height: Math.max(380, ...lanes.map((l) => 130 + l.length * 104)),
    };
  }, [graph, categoryFilter]);

  const selectedNode = layout.positioned.find((n) => n.id === selectedNodeId) || null;
  const selectedEdge = layout.edges.find((e) => e.id === selectedEdgeId) || null;

  const connectedNodeIds = useMemo(() => {
    const set = new Set();
    if (selectedNodeId) {
      set.add(selectedNodeId);
      layout.edges.forEach((e) => {
        if (e.source_id === selectedNodeId || e.target_id === selectedNodeId) {
          set.add(e.source_id);
          set.add(e.target_id);
        }
      });
    } else if (selectedEdge) {
      set.add(selectedEdge.source_id);
      set.add(selectedEdge.target_id);
    }
    return set;
  }, [selectedNodeId, selectedEdge, layout.edges]);

  const selectNode = (node) => {
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    if (onSelectItem) onSelectItem({ kind: 'node', item: node });
  };

  const selectEdge = (edge) => {
    setSelectedEdgeId(edge.id);
    setSelectedNodeId(null);
    if (onSelectItem) onSelectItem({ kind: 'edge', item: edge });
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setCategoryFilter('all');
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    if (onSelectItem) onSelectItem(null);
  };

  const handlePointerDown = (e) => {
    if (e.target.closest('[data-graph-interactive="true"]')) return;
    dragRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    setPan({
      x: Math.max(-240, Math.min(240, e.clientX - dragRef.current.x)),
      y: Math.max(-180, Math.min(180, e.clientY - dragRef.current.y)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  if (!graph || (graph.nodes || []).length === 0) {
    return (
      <div className="flex flex-col items-center justify-center border border-[#343832] bg-[#171916] px-6 py-16 text-center">
        <GitBranch className="mb-3 h-7 w-7 text-[#737970]" aria-hidden="true" />
        <h3 className="font-display text-base font-semibold text-[#E8E9E4]">
          No Attack Chain Nodes Yet
        </h3>
        <p className="mt-1.5 max-w-md text-xs text-[#A1A59D]">
          Submit a URL, message, document, or QR artifact to extract indicators and reconstruct
          relationships.
        </p>
      </div>
    );
  }

  return (
    <div className={hideInternalInspector ? '' : 'grid grid-cols-1 gap-4 xl:grid-cols-12'}>
      <div
        className={`${
          hideInternalInspector ? '' : 'xl:col-span-8'
        } border border-[#343832] bg-[#171916] overflow-hidden`}
      >
        {/* Canvas Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343832] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_TABS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setCategoryFilter(f.id)}
                className={`rounded-[2px] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  categoryFilter === f.id
                    ? 'bg-[#C8D76A] text-[#101110] font-semibold'
                    : 'bg-[#101110] text-[#A1A59D] border border-[#343832] hover:text-[#E8E9E4]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              className="rounded-[2px] border border-[#343832] bg-[#101110] p-1.5 text-[#A1A59D] hover:text-[#E8E9E4] cursor-pointer"
              aria-label="Zoom out graph"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-tabular w-11 text-center text-[11px] text-[#A1A59D]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              className="rounded-[2px] border border-[#343832] bg-[#101110] p-1.5 text-[#A1A59D] hover:text-[#E8E9E4] cursor-pointer"
              aria-label="Zoom in graph"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#343832] bg-[#101110] px-2 py-1 text-[11px] text-[#A1A59D] hover:text-[#E8E9E4] cursor-pointer"
              aria-label="Reset graph view"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Interactive Pan + Zoom Canvas */}
        <div
          className="overflow-auto bg-[#101110] p-2 cursor-grab active:cursor-grabbing select-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <svg
            viewBox={`0 0 900 ${layout.height}`}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="w-full min-w-[680px] transition-transform duration-100"
            role="img"
            aria-label="Reconstructed attack chain graph"
          >
            <defs>
              <pattern id="tg-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#171916" strokeWidth="1" />
              </pattern>
              <marker
                id="tg-arrow-verified"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 Z" fill="#C8D76A" />
              </marker>
              <marker
                id="tg-arrow-inferred"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 Z" fill="#D4A05C" />
              </marker>
            </defs>

            <rect width="900" height={layout.height} fill="url(#tg-grid)" />

            {/* Column Track Labels */}
            <text x="145" y="34" textAnchor="middle" fill="#737970" fontSize="10" fontFamily="IBM Plex Mono, monospace">
              01 · EVIDENCE ARTIFACTS
            </text>
            <text x="450" y="34" textAnchor="middle" fill="#737970" fontSize="10" fontFamily="IBM Plex Mono, monospace">
              02 · INFRASTRUCTURE
            </text>
            <text x="755" y="34" textAnchor="middle" fill="#737970" fontSize="10" fontFamily="IBM Plex Mono, monospace">
              03 · RISK TARGETS
            </text>

            {/* Edges */}
            {layout.edges.map((edge) => {
              const isSelected = selectedEdgeId === edge.id;
              const isRelatedToNode =
                selectedNodeId &&
                (edge.source_id === selectedNodeId || edge.target_id === selectedNodeId);
              const dimmed =
                (selectedNodeId && !isRelatedToNode) || (selectedEdgeId && !isSelected);
              const strokeColor = edge.is_inferred ? '#D4A05C' : '#C8D76A';
              const midX = (edge.src.x + edge.dst.x) / 2;
              const midY = (edge.src.y + edge.dst.y) / 2;
              return (
                <g
                  key={edge.id}
                  data-graph-interactive="true"
                  onClick={() => selectEdge(edge)}
                  className="cursor-pointer"
                  opacity={dimmed ? 0.25 : 1}
                >
                  <line
                    x1={edge.src.x + 86}
                    y1={edge.src.y}
                    x2={edge.dst.x - 90}
                    y2={edge.dst.y}
                    stroke={strokeColor}
                    strokeWidth={isSelected || isRelatedToNode ? 2.4 : 1.5}
                    strokeDasharray={edge.is_inferred ? '6 4' : undefined}
                    markerEnd={
                      edge.is_inferred ? 'url(#tg-arrow-inferred)' : 'url(#tg-arrow-verified)'
                    }
                  />
                  <rect
                    x={midX - 66}
                    y={midY - 11}
                    width="132"
                    height="20"
                    rx="2"
                    fill="#171916"
                    stroke={isSelected || isRelatedToNode ? strokeColor : '#343832'}
                  />
                  <text
                    x={midX}
                    y={midY + 3}
                    textAnchor="middle"
                    fill="#E8E9E4"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {edge.relationship_type}
                  </text>
                </g>
              );
            })}

            {/* Nodes with distinct forensic geometries */}
            {layout.positioned.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isNeighbor = connectedNodeIds.has(node.id);
              const dimmed = (selectedNodeId || selectedEdgeId) && !isNeighbor;
              const cfg = NODE_STYLE[node.category] || NODE_STYLE.artifact;
              const displayLabel =
                node.label.length > 21 ? `${node.label.slice(0, 19)}...` : node.label;
              const stroke = isSelected ? '#C8D76A' : cfg.stroke;

              return (
                <g
                  key={node.id}
                  data-graph-interactive="true"
                  transform={`translate(${node.x - 86}, ${node.y - 28})`}
                  onClick={() => selectNode(node)}
                  className="cursor-pointer"
                  opacity={dimmed ? 0.35 : 1}
                >
                  {cfg.shape === 'rect' && (
                    <rect
                      width="172"
                      height="56"
                      rx="2"
                      fill={isSelected ? '#20231F' : '#171916'}
                      stroke={stroke}
                      strokeWidth={isSelected ? 2 : 1.2}
                    />
                  )}
                  {cfg.shape === 'chamfer' && (
                    <polygon
                      points="10,0 162,0 172,10 172,46 162,56 10,56 0,46 0,10"
                      fill={isSelected ? '#20231F' : '#171916'}
                      stroke={stroke}
                      strokeWidth={isSelected ? 2 : 1.2}
                    />
                  )}
                  {cfg.shape === 'diamond' && (
                    <polygon
                      points="0,28 14,0 158,0 172,28 158,56 14,56"
                      fill={isSelected ? '#20231F' : '#171916'}
                      stroke={stroke}
                      strokeWidth={isSelected ? 2 : 1.2}
                    />
                  )}
                  <text
                    x="14"
                    y="19"
                    fill="#737970"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {node.node_type.replace('_', ' ').toUpperCase()}
                  </text>
                  <text
                    x="14"
                    y="38"
                    fill="#E8E9E4"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="Inter, sans-serif"
                  >
                    {displayLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#343832] bg-[#171916] px-4 py-2 text-[11px] font-mono-tabular text-[#A1A59D]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-[#C8D76A]">─── Verified Link</span>
            <span className="text-[#D4A05C]">- - - Inferred Link</span>
            <span className="text-[#7896AE]">□ Artifact</span>
            <span className="text-[#D4A05C]">⬡ Infrastructure</span>
            <span className="text-[#D85D55]">◇ Risk Target</span>
          </div>
          <span className="text-[#737970]">Drag background to pan · Click node or edge</span>
        </div>
      </div>

      {!hideInternalInspector && (
        <div className="xl:col-span-4 border border-[#343832] bg-[#171916] p-4">
          <TechnicalLabel>NODE &amp; EDGE INSPECTOR</TechnicalLabel>
          <h4 className="mt-1 font-display text-sm font-semibold text-[#E8E9E4]">
            Relationship Provenance
          </h4>

          {selectedEdge ? (
            <div className="mt-4 space-y-3 border-t border-[#343832] pt-4 text-xs">
              <div className="font-mono-tabular text-[#C8D76A]">
                {selectedEdge.relationship_type}
              </div>
              <div className="text-[#A1A59D]">
                Basis:{' '}
                <span className="text-[#E8E9E4]">
                  {selectedEdge.is_inferred ? 'Inferred Association' : 'Verified Extraction'}
                </span>{' '}
                · Confidence {Math.round((selectedEdge.confidence || 0) * 100)}%
              </div>
              <p className="leading-relaxed text-[#E8E9E4]">{selectedEdge.rationale}</p>
            </div>
          ) : selectedNode ? (
            <div className="mt-4 space-y-3 border-t border-[#343832] pt-4 text-xs">
              <div className="font-mono-tabular text-[#7896AE]">
                {selectedNode.node_type} · {selectedNode.is_verified ? 'Verified' : 'Inferred'}
              </div>
              <div className="break-all font-mono-tabular text-sm text-[#E8E9E4]">
                {selectedNode.label}
              </div>
              <div className="text-[#A1A59D]">
                Severity: <span className="text-[#E8E9E4]">{selectedNode.severity}</span>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5 border-t border-[#343832] pt-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#A1A59D]">
                <Info className="h-3.5 w-3.5 text-[#737970]" aria-hidden="true" />
                <span>Reconstructed Attack Sequences</span>
              </div>
              {(graph.reconstructed_sequences || []).length === 0 ? (
                <p className="text-xs text-[#737970]">
                  Add at least two related evidence items to reconstruct multi-step sequences.
                </p>
              ) : (
                <ul className="space-y-2 text-xs text-[#E8E9E4]">
                  {graph.reconstructed_sequences.map((seq, idx) => (
                    <li
                      key={idx}
                      className="border border-[#343832] bg-[#101110] p-2.5 font-mono-tabular leading-relaxed"
                    >
                      {seq.join(' -> ')}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
