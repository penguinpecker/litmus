"use client";

import { useState } from "react";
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
                  ? "bg-[#111111] text-white"
                  : "text-[#5C5A54] hover:bg-[#F1F0EC] hover:text-[#111111]"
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
            className="pointer-events-none absolute top-2.5 left-3 text-[#8A877F]"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => applyFilter(verdict, e.target.value)}
            placeholder="Search or paste hash…"
            className="w-full rounded-lg border border-[#E7E5E0] bg-white py-1.5 pr-3 pl-8 text-xs text-[#111111] placeholder:text-[#8A877F] focus:border-[#111111] focus:outline-none"
          />
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-10 text-center text-sm text-[#8A877F]">
          No dossiers yet
        </div>
      ) : (
        <div className="divide-y divide-[#F1F0EC] overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white">
          {items.map((item) => {
            const meta = VERDICT_META[item.overall_verdict] || VERDICT_META.UNVERIFIED;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDossier(item.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#FBFBF9]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="truncate text-sm font-medium text-[#111111]">
                      {item.input_preview}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden font-mono text-[11px] text-[#8A877F] sm:inline">
                    #{item.dossier_sha256.slice(0, 10)}
                  </span>
                  <ArrowRight size={14} weight="bold" className="text-[#8A877F]" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
