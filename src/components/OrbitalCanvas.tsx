import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MindEdge, MindNode, RING_COLORS } from '../types/mindmap';

export interface PositionedNode extends MindNode {
  x: number;
  y: number;
  ringRadius: number;
}

interface OrbitalCanvasProps {
  nodes: MindNode[];
  edges: MindEdge[];
  selectedId: string | null;
  searchQuery: string;
  stageFilter: 'all' | 'pending' | 'brainstorm' | 'approved' | 'denied';
  onSelectNode: (id: string | null) => void;
  onEditNode: (node: MindNode) => void;
  onApproveNode: (id: string) => void;
  onDenyNode: (id: string) => void;
  onUpdateNodePosition: (id: string, x: number, y: number) => void;
  onResetPositions: () => void;
}

const ORBIT_RADII = [
  { radius: 185, label: 'ORBIT 01 · APPROVED VAULT', color: 'rgba(34, 197, 94, 0.16)' },
  { radius: 310, label: 'ORBIT 02 · PENDING APPROVAL GATE', color: 'rgba(251, 191, 36, 0.15)' },
  { radius: 435, label: 'ORBIT 03 · BRAINSTORM & INTAKE', color: 'rgba(167, 139, 250, 0.14)' },
  { radius: 545, label: 'ORBIT 04 · QUARANTINED / DENIED', color: 'rgba(244, 63, 94, 0.12)' },
];

export const OrbitalCanvas: React.FC<OrbitalCanvasProps> = ({
  nodes,
  edges,
  selectedId,
  searchQuery,
  stageFilter,
  onSelectNode,
  onEditNode,
  onApproveNode,
  onDenyNode,
  onUpdateNodePosition,
  onResetPositions,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>(0.88);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
  });

  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragNodeOffsetRef = useRef<{ startX: number; startY: number; origX: number; origY: number }>({
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const hasUserPannedRef = useRef(false);

  // Center the viewport on mount and whenever container dimensions change
  const recenterViewport = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    hasUserPannedRef.current = false;
    setPan({ x: rect.width / 2, y: rect.height / 2 });
    setZoom(rect.width < 768 ? 0.62 : 0.85);
  }, []);

  useEffect(() => {
    recenterViewport();
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', recenterViewport);
      return () => window.removeEventListener('resize', recenterViewport);
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0 && !hasUserPannedRef.current) {
        setPan({ x: width / 2, y: height / 2 });
        setZoom(width < 768 ? 0.62 : 0.85);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [recenterViewport]);

  // Deterministically calculate orbital positions for all nodes
  const positionedNodes = useMemo<PositionedNode[]>(() => {
    const approvedGroup: MindNode[] = [];
    const approvalGroup: MindNode[] = [];
    const brainstormGroup: MindNode[] = [];
    const deniedGroup: MindNode[] = [];

    nodes.forEach((n) => {
      if (n.stage === 'approved') {
        approvedGroup.push(n);
      } else if (n.stage === 'denied') {
        deniedGroup.push(n);
      } else if (n.role === 'approval' || n.stage === 'active') {
        approvalGroup.push(n);
      } else {
        brainstormGroup.push(n);
      }
    });

    const placeRing = (group: MindNode[], radius: number, angleOffset: number): PositionedNode[] => {
      const count = Math.max(group.length, 1);
      return group.map((n, idx) => {
        const angle = (idx / count) * Math.PI * 2 + angleOffset;
        const defaultX = Math.cos(angle) * radius;
        const defaultY = Math.sin(angle) * (radius * 0.82); // Slight elliptical perspective matching brand mark
        return {
          ...n,
          x: typeof n.customX === 'number' ? n.customX : defaultX,
          y: typeof n.customY === 'number' ? n.customY : defaultY,
          ringRadius: radius,
        };
      });
    };

    return [
      ...placeRing(approvedGroup, 185, -Math.PI / 3),
      ...placeRing(approvalGroup, 310, -Math.PI / 6),
      ...placeRing(brainstormGroup, 435, Math.PI / 8),
      ...placeRing(deniedGroup, 545, Math.PI * 0.75),
    ];
  }, [nodes]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number; role: string; stage: string; label: string }>();
    map.set('vault-core', { x: 0, y: 0, role: 'vault', stage: 'approved', label: 'YOU · VAULT' });
    positionedNodes.forEach((n) => {
      map.set(n.id, { x: n.x, y: n.y, role: n.role, stage: n.stage, label: n.label });
    });
    return map;
  }, [positionedNodes]);

  // Compute edges: combine explicit edges + implicit links to vault-core or within orbital families
  const computedEdges = useMemo(() => {
    const result: Array<{ id: string; x1: number; y1: number; x2: number; y2: number; color: string; dashed: boolean; label?: string }> = [];
    const connectedSet = new Set<string>();

    edges.forEach((e) => {
      const a = nodeMap.get(e.from);
      const b = nodeMap.get(e.to);
      if (a && b) {
        connectedSet.add(e.from);
        connectedSet.add(e.to);
        result.push({
          id: e.id,
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          color: b.stage === 'approved' ? 'rgba(34, 197, 94, 0.35)' : 'rgba(148, 163, 184, 0.25)',
          dashed: b.stage !== 'approved',
          label: e.label,
        });
      }
    });

    // Ensure every approved node links radially to the central YOU · VAULT if not already linked
    positionedNodes.forEach((n) => {
      if (n.stage === 'approved' && !connectedSet.has(n.id)) {
        result.push({
          id: `auto-vault-${n.id}`,
          x1: 0,
          y1: 0,
          x2: n.x,
          y2: n.y,
          color: 'rgba(34, 197, 94, 0.28)',
          dashed: false,
        });
      } else if (!connectedSet.has(n.id)) {
        // Subtle radial tether to center so no node floats untethered
        result.push({
          id: `auto-tether-${n.id}`,
          x1: 0,
          y1: 0,
          x2: n.x,
          y2: n.y,
          color: 'rgba(255, 255, 255, 0.06)',
          dashed: true,
        });
      }
    });

    return result;
  }, [edges, nodeMap, positionedNodes]);

  // Filter visibility calculation
  const isNodeHighlighted = useCallback(
    (n: MindNode) => {
      const matchesSearch =
        !searchQuery.trim() ||
        n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (n.notes && n.notes.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;

      if (stageFilter === 'all') return true;
      if (stageFilter === 'approved') return n.stage === 'approved';
      if (stageFilter === 'denied') return n.stage === 'denied';
      if (stageFilter === 'pending') return n.stage !== 'approved' && n.stage !== 'denied' && n.role === 'approval';
      if (stageFilter === 'brainstorm') return n.stage !== 'approved' && n.stage !== 'denied' && n.role !== 'approval';
      return true;
    },
    [searchQuery, stageFilter]
  );

  // Canvas pointer handlers
  const handlePointerDownCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-node-id]')) return;
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingNodeId) {
      const dx = (e.clientX - dragNodeOffsetRef.current.startX) / zoom;
      const dy = (e.clientY - dragNodeOffsetRef.current.startY) / zoom;
      onUpdateNodePosition(
        draggingNodeId,
        Math.round(dragNodeOffsetRef.current.origX + dx),
        Math.round(dragNodeOffsetRef.current.origY + dy)
      );
      return;
    }

    if (!isPanning) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      hasUserPannedRef.current = true;
    }
    setPan({
      x: panStartRef.current.panX + dx,
      y: panStartRef.current.panY + dy,
    });
  };

  const handlePointerUpCanvas = () => {
    setIsPanning(false);
    setDraggingNodeId(null);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((z) => Math.min(2.2, Math.max(0.38, Number((z * factor).toFixed(3)))));
  };

  const hasCustomPositions = useMemo(() => nodes.some((n) => typeof n.customX === 'number'), [nodes]);

  return (
    <section
      ref={containerRef}
      id="map-container"
      className="relative flex-1 h-full min-h-[380px] rounded-xl bg-[#090d14]/90 border border-white/[0.08] overflow-hidden select-none"
      aria-label="Interactive spatial mind map"
    >
      {/* Subtle Top-Left Legend & Spatial Coordinates HUD */}
      <div className="pointer-events-none absolute top-3 left-3.5 z-10 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-400">
        <span className="font-medium text-slate-200">Orbital Topology</span>
        <span aria-hidden="true">·</span>
        <span className="text-emerald-400">Emerald: Approved Vault</span>
        <span aria-hidden="true">·</span>
        <span className="text-amber-400">Amber: Pending Approval</span>
        <span aria-hidden="true">·</span>
        <span className="text-violet-400">Violet: Brainstorm</span>
        <span aria-hidden="true">·</span>
        <span className="text-rose-400">Rose: Quarantined</span>
      </div>

      {/* Interactive Zoom / View Controls */}
      <div className="absolute bottom-3 left-3.5 z-10 flex items-center gap-1 rounded-lg bg-[#111722]/90 border border-white/[0.08] p-1 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
          className="px-2.5 py-1 text-xs font-mono text-slate-300 hover:text-white hover:bg-white/[0.06] rounded transition-colors whitespace-nowrap shrink-0"
          title="Zoom In"
        >
          + Zoom
        </button>
        <span className="px-2 text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.38, Number((z - 0.15).toFixed(2))))}
          className="px-2.5 py-1 text-xs font-mono text-slate-300 hover:text-white hover:bg-white/[0.06] rounded transition-colors whitespace-nowrap shrink-0"
          title="Zoom Out"
        >
          - Zoom
        </button>
        <div className="h-3.5 w-px bg-white/10 mx-0.5" />
        <button
          type="button"
          onClick={recenterViewport}
          className="px-2.5 py-1 text-xs text-slate-300 hover:text-white hover:bg-white/[0.06] rounded transition-colors whitespace-nowrap shrink-0"
          title="Center on YOU · VAULT"
        >
          Center Vault
        </button>
        {hasCustomPositions && (
          <button
            type="button"
            onClick={onResetPositions}
            className="px-2.5 py-1 text-xs text-violet-300 hover:text-violet-200 hover:bg-violet-500/10 rounded transition-colors whitespace-nowrap shrink-0"
            title="Snap all dragged nodes back to deterministic orbital rings"
          >
            Snap to Orbits
          </button>
        )}
      </div>

      {/* Empty Map Overlay if 0 nodes */}
      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-sm rounded-xl bg-[#111722]/95 border border-white/10 p-5 shadow-2xl">
            <p className="text-sm font-semibold text-white">Clean Local Vault</p>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Nothing is on the orbital map yet. Paste raw notes in the left Intake rail or render a JSON/Markdown blueprint from the right drawer.
            </p>
          </div>
        </div>
      )}

      {/* Main SVG Canvas */}
      <svg
        id="map"
        role="application"
        aria-label="Interactive mind map"
        tabIndex={0}
        onPointerDown={handlePointerDownCanvas}
        onPointerMove={handlePointerMoveCanvas}
        onPointerUp={handlePointerUpCanvas}
        onPointerLeave={handlePointerUpCanvas}
        onWheel={handleWheel}
        onClick={(e) => {
          if (!(e.target as Element).closest('[data-node-id]')) {
            onSelectNode(null);
          }
        }}
        className={`w-full h-full block touch-none ${
          draggingNodeId ? 'cursor-move' : isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <defs>
          <radialGradient id="vaultCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(16, 185, 129, 0.28)" />
            <stop offset="65%" stopColor="rgba(16, 185, 129, 0.05)" />
            <stop offset="100%" stopColor="rgba(16, 185, 129, 0)" />
          </radialGradient>
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Ambient Core Halo */}
          <circle cx={0} cy={0} r={130} fill="url(#vaultCoreGlow)" pointerEvents="none" />

          {/* Crosshair Axis Hairlines */}
          <line x1={-750} y1={0} x2={750} y2={0} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />
          <line x1={0} y1={-600} x2={0} y2={600} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />

          {/* Orbital Ring Bands */}
          <g id="rings" aria-hidden="true">
            {ORBIT_RADII.map((orbit) => (
              <g key={orbit.radius}>
                <ellipse
                  cx={0}
                  cy={0}
                  rx={orbit.radius}
                  ry={Math.round(orbit.radius * 0.82)}
                  fill="none"
                  stroke={orbit.color}
                  strokeWidth={1.1}
                  strokeDasharray={orbit.radius === 185 ? undefined : '5 5'}
                />
                <text
                  x={0}
                  y={-Math.round(orbit.radius * 0.82) - 7}
                  textAnchor="middle"
                  fill="rgba(148, 163, 184, 0.42)"
                  style={{ fontSize: '9.5px', fontFamily: 'JetBrains Mono, monospace', letterSpacing: '0.08em' }}
                >
                  {orbit.label}
                </text>
              </g>
            ))}
          </g>

          {/* Graph Links / Edges */}
          <g id="links" aria-hidden="true">
            {computedEdges.map((edge) => {
              const midX = (edge.x1 + edge.x2) / 2;
              const midY = (edge.y1 + edge.y2) / 2;
              return (
                <g key={edge.id}>
                  <line
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke={edge.color}
                    strokeWidth={1.25}
                    strokeDasharray={edge.dashed ? '4 4' : undefined}
                  />
                  {edge.label && (
                    <text
                      x={midX}
                      y={midY - 4}
                      textAnchor="middle"
                      fill="rgba(148, 163, 184, 0.55)"
                      style={{ fontSize: '9px', fontFamily: 'JetBrains Mono, monospace' }}
                    >
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* Center Anchor Node: YOU · VAULT */}
          <g
            data-node-id="vault-core"
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onSelectNode(null);
            }}
          >
            <circle
              cx={0}
              cy={0}
              r={46}
              fill="#0d1520"
              stroke="#10b981"
              strokeWidth={1.75}
            />
            <circle
              cx={0}
              cy={0}
              r={38}
              fill="none"
              stroke="rgba(16, 185, 129, 0.25)"
              strokeWidth={1}
            />
            <text
              x={0}
              y={-3}
              textAnchor="middle"
              fill="#f8fafc"
              style={{ fontSize: '11.5px', fontWeight: 700, letterSpacing: '0.04em' }}
            >
              YOU · VAULT
            </text>
            <text
              x={0}
              y={12}
              textAnchor="middle"
              fill="#10b981"
              style={{ fontSize: '9px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}
            >
              LOCAL ROOT
            </text>
          </g>

          {/* Orbital Nodes */}
          {positionedNodes.map((n) => {
            const isSelected = n.id === selectedId;
            const isVisible = isNodeHighlighted(n);
            const strokeColor =
              n.stage === 'approved'
                ? RING_COLORS.done
                : n.stage === 'denied'
                ? RING_COLORS.denied
                : n.stage === 'active'
                ? '#ffffff'
                : RING_COLORS[n.role] || '#38bdf8';

            const statusBadgeText =
              n.stage === 'approved'
                ? 'APPROVED · VAULT'
                : n.stage === 'denied'
                ? 'DENIED · HOLD'
                : n.stage === 'active'
                ? 'EDITING NOW'
                : n.role === 'approval'
                ? 'PENDING APPROVAL'
                : 'BRAINSTORM · INTAKE';

            const truncatedLabel = n.label.length > 26 ? `${n.label.slice(0, 25)}…` : n.label;

            return (
              <g
                key={n.id}
                data-node-id={n.id}
                data-node={n.id}
                transform={`translate(${n.x}, ${n.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${n.label} (${statusBadgeText})`}
                style={{ opacity: isVisible ? 1 : 0.2, transition: 'opacity 150ms ease' }}
                className="node cursor-pointer focus:outline-none"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDraggingNodeId(n.id);
                  dragNodeOffsetRef.current = {
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: n.x,
                    origY: n.y,
                  };
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNode(n.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onEditNode(n);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectNode(n.id);
                  }
                }}
              >
                {/* Selection Outer Ring */}
                {isSelected && (
                  <rect
                    x={-100}
                    y={-34}
                    width={200}
                    height={68}
                    rx={13}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                  />
                )}

                {/* Main Node Card Surface */}
                <rect
                  x={-94}
                  y={-28}
                  width={188}
                  height={56}
                  rx={10}
                  fill={isSelected ? '#162032' : '#0e1420'}
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 2.2 : 1.2}
                />

                {/* Top Category & Stage Kicker */}
                <text
                  x={0}
                  y={-9}
                  textAnchor="middle"
                  fill="#f1f5f9"
                  style={{ fontSize: '12px', fontWeight: 600 }}
                >
                  {truncatedLabel}
                </text>

                {/* Bottom Semantic Status Line (Text + Color for Accessibility) */}
                <text
                  x={0}
                  y={12}
                  textAnchor="middle"
                  fill={strokeColor}
                  style={{
                    fontSize: '9.5px',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontWeight: 600,
                    letterSpacing: '0.03em',
                  }}
                >
                  {n.type} · {statusBadgeText}
                </text>

                {/* Quick Inline Action Pills when Node is Selected and Pending */}
                {isSelected && (
                  <g transform="translate(0, 46)">
                    {n.stage !== 'approved' && (
                      <g
                        onClick={(e) => {
                          e.stopPropagation();
                          onApproveNode(n.id);
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={-88}
                          y={-12}
                          width={56}
                          height={22}
                          rx={5}
                          fill="#10b981"
                        />
                        <text
                          x={-60}
                          y={3}
                          textAnchor="middle"
                          fill="#052e16"
                          style={{ fontSize: '9.5px', fontWeight: 700 }}
                        >
                          Approve
                        </text>
                      </g>
                    )}

                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditNode(n);
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={-26}
                        y={-12}
                        width={52}
                        height={22}
                        rx={5}
                        fill="#1e293b"
                        stroke="rgba(255,255,255,0.2)"
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={3}
                        textAnchor="middle"
                        fill="#e2e8f0"
                        style={{ fontSize: '9.5px', fontWeight: 600 }}
                      >
                        Edit
                      </text>
                    </g>

                    {n.stage !== 'denied' && (
                      <g
                        onClick={(e) => {
                          e.stopPropagation();
                          onDenyNode(n.id);
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={32}
                          y={-12}
                          width={56}
                          height={22}
                          rx={5}
                          fill="#3f1221"
                          stroke="#f43f5e"
                          strokeWidth={1}
                        />
                        <text
                          x={60}
                          y={3}
                          textAnchor="middle"
                          fill="#fda4af"
                          style={{ fontSize: '9.5px', fontWeight: 600 }}
                        >
                          Deny
                        </text>
                      </g>
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </section>
  );
};
