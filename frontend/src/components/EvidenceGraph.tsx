"use client";

import { useMemo, useState } from "react";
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
}

const COL_X: Record<GraphNode["node_type"], number> = {
  input: 95,
  domain: 320,
  media: 320,
  claim: 320,
  source: 600,
  skeptic: 855,
};

export function EvidenceGraph({ nodes, edges }: EvidenceGraphProps) {
  const [selectedId, setSelectedId] = useState<string>(nodes[0]?.id || "");

  const { positioned, height } = useMemo(() => {
    const groups: Record<number, GraphNode[]> = { 0: [], 1: [], 2: [], 3: [] };
    for (const n of nodes) {
      if (n.node_type === "input") groups[0].push(n);
      else if (n.node_type === "claim" || n.node_type === "domain" || n.node_type === "media") groups[1].push(n);
      else if (n.node_type === "source") groups[2].push(n);
      else groups[3].push(n);
    }

    const maxRows = Math.max(groups[0].length, groups[1].length, groups[2].length, groups[3].length, 1);
    const svgHeight = Math.max(300, maxRows * 74 + 60);
    const placed: PositionedNode[] = [];

    Object.values(groups).forEach((list) => {
      const step = svgHeight / (list.length + 1);
      list.forEach((node, idx) => {
        placed.push({
          ...node,
          x: COL_X[node.node_type],
          y: Math.round(step * (idx + 1)),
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
    if (rel === "contradicts") return "#E11D48";
    if (rel === "mangled" || rel === "flags") return "#D97706";
    if (rel === "audits") return "#111111";
    return "#C4C1B8";
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white">
      <div className="overflow-x-auto bg-[#FBFBF9] p-3">
        <svg
          viewBox={`0 0 980 ${height}`}
          className="min-w-[740px] w-full"
          role="img"
          aria-label="Evidence provenance graph"
        >
          {edges.map((e, idx) => {
            const src = byId.get(e.source);
            const tgt = byId.get(e.target);
            if (!src || !tgt) return null;
            const x1 = src.x + 86;
            const y1 = src.y;
            const x2 = tgt.x - 86;
            const y2 = tgt.y;
            const mx = (x1 + x2) / 2;
            return (
              <path
                key={`${e.source}-${e.target}-${idx}`}
                d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={edgeStroke(e.relation)}
                strokeWidth={e.relation === "contradicts" || e.relation === "supports" ? 1.8 : 1.3}
                strokeOpacity={0.75}
              />
            );
          })}

          {positioned.map((node) => {
            const vMeta =
              node.verdict && node.verdict in VERDICT_META
                ? VERDICT_META[node.verdict as Verdict]
                : null;
            const isSelected = selected?.id === node.id;
            const fill = vMeta ? vMeta.fillHex : "#FFFFFF";
            const stroke = isSelected ? "#111111" : vMeta ? vMeta.strokeHex : "#D4D1C9";
            const textColor = vMeta ? vMeta.textHex : "#111111";

            const lines =
              node.label.length > 26
                ? [node.label.slice(0, 26), node.label.slice(26, 52) + (node.label.length > 52 ? "…" : "")]
                : [node.label];

            return (
              <g
                key={node.id}
                transform={`translate(${node.x - 86}, ${node.y - 23})`}
                onClick={() => setSelectedId(node.id)}
                className="cursor-pointer"
              >
                <rect
                  width={172}
                  height={46}
                  rx={8}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 2 : 1.2}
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
              </g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E5E0] px-5 py-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase text-[#8A877F]">
              {selected.node_type}
            </span>
            <span className="font-medium text-[#111111]">{selected.label}</span>
          </div>
          {typeof selected.meta?.url === "string" && (
            <a
              href={selected.meta.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#111111] underline decoration-[#D4D1C9] underline-offset-4 hover:decoration-[#111111]"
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
