"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowSquareOut } from "@phosphor-icons/react";
import type { GraphEdge, GraphNode, Verdict } from "@/lib/types";
import { VERDICT_META } from "./verdictStyles";

interface EvidenceGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface PositionedNode extends GraphNode {
  x: number;
  y: number;
  col: number;
}

const COL_X: Record<GraphNode["node_type"], { x: number; col: number }> = {
  input: { x: 100, col: 0 },
  domain: { x: 325, col: 1 },
  media: { x: 325, col: 1 },
  claim: { x: 325, col: 1 },
  source: { x: 605, col: 2 },
  skeptic: { x: 865, col: 3 },
};

const STAGE_HEADERS = [
  { x: 100, label: "INGEST" },
  { x: 325, label: "TARGETS / CLAIMS" },
  { x: 605, label: "SKILLS & SOURCES" },
  { x: 865, label: "CONSENSUS" },
];

export function EvidenceGraph({ nodes, edges }: EvidenceGraphProps) {
  const [selectedId, setSelectedId] = useState<string>("");

  const { positioned, height } = useMemo(() => {
    const groups: Record<number, GraphNode[]> = { 0: [], 1: [], 2: [], 3: [] };
    for (const n of nodes) {
      groups[COL_X[n.node_type].col].push(n);
    }

    const maxRows = Math.max(groups[0].length, groups[1].length, groups[2].length, groups[3].length, 1);
    const svgHeight = Math.max(360, maxRows * 74 + 92);
    const placed: PositionedNode[] = [];

    Object.values(groups).forEach((list) => {
      const usableH = svgHeight - 48;
      const step = usableH / (list.length + 1);
      list.forEach((node, idx) => {
        const cfg = COL_X[node.node_type];
        placed.push({
          ...node,
          x: cfg.x,
          y: Math.round(38 + step * (idx + 1)),
          col: cfg.col,
        });
      });
    });

    return { positioned: placed, height: svgHeight };
  }, [nodes]);

  const byId = useMemo(() => {
    const map = new Map<string, PositionedNode>();
    for (const n of positioned) map.set(n.id, n);
    return map;
  }, [positioned]);

  const selected = selectedId ? byId.get(selectedId) || null : null;

  // Highlight directly connected edges & neighbors when a node is selected; full illumination by default
  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (!selected) {
      for (const n of positioned) set.add(n.id);
      return set;
    }
    set.add(selected.id);
    for (const e of edges) {
      if (e.source === selected.id) set.add(e.target);
      if (e.target === selected.id) set.add(e.source);
    }
    return set;
  }, [selected, edges, positioned]);

  const edgeStroke = (rel: GraphEdge["relation"]) => {
    if (rel === "supports") return "#10B981";
    if (rel === "contradicts") return "#F43F5E";
    if (rel === "mangled" || rel === "flags") return "#F59E0B";
    if (rel === "audits") return "#38BDF8";
    return "rgba(255,255,255,0.34)";
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D1017]/88 backdrop-blur-xl">
      <div className="overflow-x-auto bg-[#07090E] p-3">
        <svg
          viewBox={`0 0 980 ${height}`}
          className="min-w-[760px] w-full"
          role="img"
          aria-label="Evidence provenance signal graph"
        >
          <defs>
            <pattern id="litmusBlueprintGrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.85" fill="rgba(255,255,255,0.08)" />
            </pattern>
          </defs>

          {/* Tactical Blueprint Dot Grid */}
          <rect width="980" height={height} fill="url(#litmusBlueprintGrid)" />

          {/* Stage Column Headers */}
          {STAGE_HEADERS.map((h) => (
            <g key={h.label}>
              <line
                x1={h.x}
                y1={28}
                x2={h.x}
                y2={height - 12}
                stroke="rgba(255,255,255,0.04)"
                strokeDasharray="3 5"
              />
              <text
                x={h.x}
                y={19}
                textAnchor="middle"
                fill="#6B7280"
                className="font-mono text-[9px] font-semibold tracking-[0.14em]"
              >
                {h.label}
              </text>
            </g>
          ))}

          {/* Self-drawing Bezier conduits + flowing glowing signal packets */}
          {edges.map((e, idx) => {
            const src = byId.get(e.source);
            const tgt = byId.get(e.target);
            if (!src || !tgt) return null;
            const x1 = src.x + 88;
            const y1 = src.y;
            const x2 = tgt.x - 88;
            const y2 = tgt.y;
            const mx = (x1 + x2) / 2;
            const d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
            const stroke = edgeStroke(e.relation);
            const isHighlighted = !selected || e.source === selected.id || e.target === selected.id;
            const pathId = `edge-p-${idx}`;

            return (
              <g key={`${e.source}-${e.target}-${idx}`} opacity={isHighlighted ? 1 : 0.24}>
                <motion.path
                  id={pathId}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isHighlighted ? 1.6 : 1.1}
                  strokeOpacity={0.35}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.52, delay: 0.06 + idx * 0.025, ease: [0.23, 1, 0.32, 1] }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isHighlighted ? 1.8 : 1.2}
                  strokeOpacity={0.85}
                  className="signal-flow"
                />
                {isHighlighted && (
                  <circle r="2.7" fill="#FFFFFF" stroke={stroke} strokeWidth="1.2">
                    <animateMotion dur={`${2.1 + (idx % 4) * 0.35}s`} repeatCount="indefinite" path={d} />
                  </circle>
                )}
              </g>
            );
          })}

          {/* Staggered Forensic Nodes with Score Rings */}
          {positioned.map((node, idx) => {
            const vMeta =
              node.verdict && node.verdict in VERDICT_META
                ? VERDICT_META[node.verdict as Verdict]
                : null;
            const isSelected = selected?.id === node.id;
            const isConnected = connectedIds.has(node.id);
            const fill = vMeta ? vMeta.fillHex : "rgba(255,255,255,0.04)";
            const stroke = isSelected ? "#FFFFFF" : vMeta ? vMeta.strokeHex : "rgba(255,255,255,0.2)";
            const textColor = vMeta ? vMeta.textHex : "#E5E7EB";
            const scoreNum = typeof node.meta?.score === "number" ? node.meta.score : null;
            const confNum = typeof node.meta?.confidence === "number" ? Math.round(node.meta.confidence * 100) : null;
            const badgeNum = scoreNum ?? confNum;

            const maxChars = badgeNum != null ? 21 : 25;
            const lines =
              node.label.length > maxChars
                ? [node.label.slice(0, maxChars), node.label.slice(maxChars, maxChars * 2) + (node.label.length > maxChars * 2 ? "…" : "")]
                : [node.label];

            return (
              <motion.g
                key={node.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: isConnected ? 1 : 0.42 }}
                transition={{ duration: 0.28, delay: node.col * 0.07 + (idx % 4) * 0.025, ease: [0.23, 1, 0.32, 1] }}
                transform={`translate(${node.x - 88}, ${node.y - 24})`}
                onClick={() => setSelectedId((prev) => (prev === node.id ? "" : node.id))}
                className="cursor-pointer"
              >
                <rect
                  width={176}
                  height={48}
                  rx={10}
                  fill="#0B0E15"
                  stroke={stroke}
                  strokeWidth={isSelected ? 1.9 : 1.15}
                />
                <rect width={176} height={48} rx={10} fill={fill} />
                <text
                  x={10}
                  y={lines.length === 1 ? 28 : 20}
                  fill={textColor}
                  className="text-[11px] font-medium"
                >
                  {lines[0]}
                </text>
                {lines[1] && (
                  <text x={10} y={35} fill={textColor} className="text-[11px] font-medium">
                    {lines[1]}
                  </text>
                )}

                {/* Per-node Circular Score Ring */}
                {badgeNum != null && (
                  <g transform="translate(154, 24)">
                    <circle r="13" fill="#07080B" stroke="rgba(255,255,255,0.12)" strokeWidth="2.2" />
                    <circle
                      r="13"
                      fill="none"
                      stroke={stroke}
                      strokeWidth="2.2"
                      strokeDasharray={`${(badgeNum / 100) * 81.68} 81.68`}
                      transform="rotate(-90)"
                    />
                    <text
                      y="3.2"
                      textAnchor="middle"
                      fill="#F5F5F7"
                      className="font-mono text-[8.5px] font-semibold tabular-nums"
                    >
                      {badgeNum}
                    </text>
                  </g>
                )}
              </motion.g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-5 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#9CA3AF]">
              {selected.node_type}
            </span>
            <span className="font-medium text-[#F5F5F7]">{selected.label}</span>
            {typeof selected.meta?.metric === "string" && (
              <span className="font-mono text-[11px] text-[#38BDF8]">{selected.meta.metric}</span>
            )}
            {typeof selected.meta?.finding === "string" && (
              <span className="text-[#9CA3AF]">— {selected.meta.finding}</span>
            )}
          </div>
          {typeof selected.meta?.url === "string" && (
            <a
              href={selected.meta.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#F5F5F7] underline decoration-white/25 underline-offset-4 hover:decoration-white"
            >
              <span>Open</span>
              <ArrowSquareOut size={12} weight="bold" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}
