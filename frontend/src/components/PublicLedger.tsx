"use client";

import { useState } from "react";
import { ArrowRight, Fingerprint, MagnifyingGlass } from "@phosphor-icons/react";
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
  stats,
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
    <section className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
              Public Verification Ledger
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Every completed audit is indexed in SQLite / Cloudflare D1 with its SHA-256 dossier receipt for reproducible lookup.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums">
            <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[#0F172A]">
              Total: {stats.total || 0}
            </span>
            <span className="rounded-lg bg-[#FEF2F2] px-2.5 py-1 text-[#991B1B]">
              Refuted: {stats.REFUTED || 0}
            </span>
            <span className="rounded-lg bg-[#FFFBEB] px-2.5 py-1 text-[#92400E]">
              Mangled: {stats.MANGLED || 0}
            </span>
            <span className="rounded-lg bg-[#F5F3FF] px-2.5 py-1 text-[#5B21B6]">
              Synthetic: {stats.SYNTHETIC || 0}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_VERDICTS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => applyFilter(v, q)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  verdict === v
                    ? "bg-[#0F172A] text-white"
                    : "bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0]"
                }`}
              >
                {v === "ALL" ? "All Verdicts" : VERDICT_META[v].label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <MagnifyingGlass
              size={15}
              weight="bold"
              className="pointer-events-none absolute top-2.5 left-3 text-[#64748B]"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => applyFilter(verdict, e.target.value)}
              placeholder="Search claims or SHA-256 hash…"
              className="w-full rounded-xl border border-[#CBD5E1] bg-white py-2 pr-3 pl-9 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#475569]">
          No forensic dossiers logged yet. Run a verification from the Workbench to populate the ledger.
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          {items.map((item) => {
            const meta = VERDICT_META[item.overall_verdict] || VERDICT_META.UNVERIFIED;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDossier(item.id)}
                className="flex w-full flex-col gap-2 px-5 py-4 text-left transition hover:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-mono text-[11px] uppercase text-[#64748B]">
                      {item.input_type}
                    </span>
                    <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="truncate text-sm font-medium text-[#0F172A]">
                    {item.input_preview}
                  </div>
                  <div className="line-clamp-1 text-xs text-[#475569]">{item.summary}</div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#64748B]">
                    <Fingerprint size={13} weight="bold" />
                    {item.dossier_sha256.slice(0, 12)}…
                  </span>
                  <ArrowRight size={16} weight="bold" className="text-[#1D4ED8]" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
