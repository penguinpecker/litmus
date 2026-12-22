"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, MagnifyingGlass } from "@phosphor-icons/react";
import type { LedgerSummaryItem, Verdict } from "@/lib/types";
import { VERDICT_META } from "./verdictStyles";

interface PublicLedgerProps {
  items: LedgerSummaryItem[];
  stats: Record<string, number>;
  onFilter: (verdict: string, query: string) => void;
  onSelectDossier: (id: string) => void;
}

const FILTER_VERDICTS: Array<"ALL" | Verdict> = [
  "ALL",
  "REFUTED",
  "MANGLED",
  "SYNTHETIC",
  "VERIFIED",
  "UNVERIFIED",
];

export function PublicLedger({
  items,
  onFilter,
  onSelectDossier,
}: PublicLedgerProps) {
  const [verdict, setVerdict] = useState<string>("ALL");
  const [q, setQ] = useState("");

  const applyFilter = (nextVerdict: string, nextQ: string) => {
    setVerdict(nextVerdict);
    setQ(nextQ);
    onFilter(nextVerdict, nextQ);
  };

  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1">
          {FILTER_VERDICTS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => applyFilter(v, q)}
              className={`pressable rounded-md px-2.5 py-1 text-xs font-medium ${
                verdict === v
                  ? "bg-[#F5F5F7] text-[#07080B]"
                  : "text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              {v === "ALL" ? "All" : VERDICT_META[v].label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <MagnifyingGlass
            size={14}
            weight="bold"
            className="pointer-events-none absolute top-2.5 left-3 text-[#6B7280]"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => applyFilter(verdict, e.target.value)}
            placeholder="Search or paste hash…"
            className="w-full rounded-lg border border-white/10 bg-[#0D1017]/90 py-1.5 pr-3 pl-8 text-xs text-[#F5F5F7] placeholder:text-[#6B7280] focus:border-white/30 focus:outline-none"
          />
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.09] bg-[#0D1017]/80 p-10 text-center text-sm text-[#6B7280]">
          No dossiers yet
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D1017]/85 backdrop-blur-xl">
          {items.map((item, idx) => {
            const meta = VERDICT_META[item.overall_verdict] || VERDICT_META.UNVERIFIED;
            return (
              <motion.button
                key={item.id}
                type="button"
                initial={{ opacity: 0, transform: "translateY(6px)" }}
                animate={{ opacity: 1, transform: "translateY(0px)" }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.25), ease: [0.23, 1, 0.32, 1] }}
                onClick={() => onSelectDossier(item.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-white/[0.04]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="truncate text-sm font-medium text-[#F5F5F7]">
                      {item.input_preview}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden font-mono text-[11px] text-[#6B7280] sm:inline">
                    #{item.dossier_sha256.slice(0, 10)}
                  </span>
                  <ArrowRight size={14} weight="bold" className="text-[#6B7280]" />
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </section>
  );
}
