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
  input: { x: 95, col: 0 },
  domain: { x: 320, col: 1 },
  media: { x: 320, col: 1 },
  claim: { x: 320, col: 1 },
  source: { x: 600, col: 2 },
  skeptic: { x: 855, col: 3 },
};

export function EvidenceGraph({ nodes, edges }: EvidenceGraphProps) {
  const [selectedId, setSelectedId] = useState<string>(nodes[0]?.id || "");

  const { positioned, height } = useMemo(() => {
    const groups: Record<number, GraphNode[]> = { 0: [], 1: [], 2: [], 3: [] };
    for (const n of nodes) {
      groups[COL_X[n.node_type].col].push(n);
    }

    const maxRows = Math.max(groups[0].length, groups[1].length, groups[2].length, groups[3].length, 1);
    const svgHeight = Math.max(320, maxRows * 74 + 60);
    const placed: PositionedNode[] = [];

    Object.values(groups).forEach((list) => {
      const step = svgHeight / (list.length + 1);
      list.forEach((node, idx) => {
        const cfg = COL_X[node.node_type];
        placed.push({
          ...node,
          x: cfg.x,
          y: Math.round(step * (idx + 1)),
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

  const selected = byId.get(selectedId) || positioned[0] || null;

  const edgeStroke = (rel: GraphEdge["relation"]) => {
    if (rel === "supports") return "#10B981";
    if (rel === "contradicts") return "#F43F5E";
    if (rel === "mangled" || rel === "flags") return "#F59E0B";
    if (rel === "audits") return "#38BDF8";
    return "rgba(255,255,255,0.28)";
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D1017]/88 backdrop-blur-xl">
      <div className="overflow-x-auto bg-[#080A0F] p-3">
        <svg
          viewBox={`0 0 980 ${height}`}
          className="min-w-[740px] w-full"
          role="img"
          aria-label="Evidence provenance graph"
        >
          {/* Base self-drawing bezier paths + glowing live signal flow overlay */}
          {edges.map((e, idx) => {
            const src = byId.get(e.source);
            const tgt = byId.get(e.target);
            if (!src || !tgt) return null;
            const x1 = src.x + 86;
            const y1 = src.y;
            const x2 = tgt.x - 86;
            const y2 = tgt.y;
            const mx = (x1 + x2) / 2;
            const d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
            const stroke = edgeStroke(e.relation);

            return (
              <g key={`${e.source}-${e.target}-${idx}`}>
                <motion.path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={1.3}
                  strokeOpacity={0.32}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.55, delay: 0.08 + idx * 0.03, ease: [0.23, 1, 0.32, 1] }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={1.6}
                  strokeOpacity={0.85}
                  className="signal-flow"
                />
              </g>
            );
          })}

          {/* Staggered Column-Cascading Nodes */}
          {positioned.map((node, idx) => {
            const vMeta =
              node.verdict && node.verdict in VERDICT_META
                ? VERDICT_META[node.verdict as Verdict]
                : null;
            const isSelected = selected?.id === node.id;
            const fill = vMeta ? vMeta.fillHex : "rgba(255,255,255,0.04)";
            const stroke = isSelected ? "#FFFFFF" : vMeta ? vMeta.strokeHex : "rgba(255,255,255,0.18)";
            const textColor = vMeta ? vMeta.textHex : "#E5E7EB";

            const lines =
              node.label.length > 26
                ? [node.label.slice(0, 26), node.label.slice(26, 52) + (node.label.length > 52 ? "…" : "")]
                : [node.label];

            return (
              <motion.g
                key={node.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.32, delay: node.col * 0.09 + (idx % 4) * 0.03, ease: [0.23, 1, 0.32, 1] }}
                transform={`translate(${node.x - 86}, ${node.y - 23})`}
                onClick={() => setSelectedId(node.id)}
                className="cursor-pointer"
              >
                <rect
                  width={172}
                  height={46}
                  rx={9}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 1.8 : 1.15}
                />
                <text
                  x={10}
                  y={lines.length === 1 ? 27 : 19}
                  fill={textColor}
                  className="text-[11px] font-medium"
                >
                  {lines[0]}
                </text>
                {lines[1] && (
                  <text x={10} y={34} fill={textColor} className="text-[11px] font-medium">
                    {lines[1]}
                  </text>
                )}
              </motion.g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-5 py-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase text-[#6B7280]">
              {selected.node_type}
            </span>
            <span className="font-medium text-[#F5F5F7]">{selected.label}</span>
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
