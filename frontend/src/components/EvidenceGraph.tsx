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
    const svgHeight = Math.max(340, maxRows * 78 + 70);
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
    if (rel === "supports") return "#059669";
    if (rel === "contradicts") return "#DC2626";
    if (rel === "mangled" || rel === "flags") return "#D97706";
    if (rel === "audits") return "#1D4ED8";
    return "#94A3B8";
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Claim-to-Evidence Provenance Graph
          </h3>
          <p className="text-xs text-[#64748B]">
            Every extracted claim linked to retrieved registries, forensic signals, and the Adversarial Skeptic audit
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#475569]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#059669]" /> Supports
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#D97706]" /> Mangled / Flagged
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#DC2626]" /> Contradicts
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" /> Skeptic Audit
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#FAFBFD]">
        <svg
          viewBox={`0 0 980 ${height}`}
          className="min-w-[780px] w-full"
          role="img"
          aria-label="Claim to evidence provenance graph"
        >
          {/* Column guides */}
          {[
            { x: 95, label: "INPUT" },
            { x: 320, label: "CLAIMS & FORENSICS" },
            { x: 600, label: "PRIMARY SOURCES" },
            { x: 855, label: "SKEPTIC VERDICT" },
          ].map((col) => (
            <text
              key={col.label}
              x={col.x}
              y={22}
              textAnchor="middle"
              className="fill-[#64748B] font-mono text-[10px] font-semibold tracking-wider"
            >
              {col.label}
            </text>
          ))}

          {/* Edges */}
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
                strokeWidth={e.relation === "contradicts" || e.relation === "supports" ? 2 : 1.5}
                strokeOpacity={0.72}
              />
            );
          })}

          {/* Nodes */}
          {positioned.map((node) => {
            const vMeta =
              node.verdict && node.verdict in VERDICT_META
                ? VERDICT_META[node.verdict as Verdict]
                : null;
            const isSelected = selected?.id === node.id;
            const fill = vMeta ? vMeta.fillHex : "#FFFFFF";
            const stroke = isSelected ? "#0F172A" : vMeta ? vMeta.strokeHex : "#CBD5E1";
            const textColor = vMeta ? vMeta.textHex : "#0F172A";

            const lines =
              node.label.length > 26
                ? [node.label.slice(0, 26), node.label.slice(26, 52) + (node.label.length > 52 ? "…" : "")]
                : [node.label];

            return (
              <g
                key={node.id}
                transform={`translate(${node.x - 86}, ${node.y - 24})`}
                onClick={() => setSelectedId(node.id)}
                className="cursor-pointer"
              >
                <rect
                  width={172}
                  height={48}
                  rx={10}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 2.2 : 1.3}
                />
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
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Inspector */}
      {selected && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs">
          <div>
            <span className="font-mono font-semibold uppercase text-[#475569]">
              {selected.node_type}
            </span>
            <span className="mx-2 text-[#CBD5E1]">|</span>
            <span className="font-medium text-[#0F172A]">{selected.label}</span>
            {selected.verdict && (
              <span className="ml-2 font-mono font-semibold text-[#334155]">
                [{selected.verdict}]
              </span>
            )}
          </div>
          {typeof selected.meta?.url === "string" && (
            <a
              href={selected.meta.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline"
            >
              <span>Open primary record</span>
              <ArrowSquareOut size={14} weight="bold" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}
