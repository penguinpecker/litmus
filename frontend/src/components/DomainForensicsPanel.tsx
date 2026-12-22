"use client";

import { ArrowSquareOut } from "@phosphor-icons/react";
import type { DomainForensics } from "@/lib/types";

interface DomainForensicsPanelProps {
  domain: DomainForensics;
}

export function DomainForensicsPanel({ domain }: DomainForensicsPanelProps) {
  const riskClass =
    domain.risk_level === "high"
      ? "bg-[#F43F5E]/15 text-[#FDA4AF] border-[#F43F5E]/40"
      : domain.risk_level === "medium"
        ? "bg-[#F59E0B]/14 text-[#FCD34D] border-[#F59E0B]/35"
        : "bg-[#10B981]/14 text-[#6EE7B7] border-[#10B981]/35";

  return (
    <section className="space-y-4 rounded-2xl border border-white/[0.09] bg-[#0D1017]/88 p-5 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-sm font-semibold text-[#F5F5F7]">{domain.domain}</span>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${riskClass}`}>
            {domain.risk_level}
          </span>
        </div>

        {domain.wayback_url && (
          <a
            href={domain.wayback_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#F5F5F7] underline decoration-white/25 underline-offset-4 hover:decoration-white"
          >
            <span>Wayback</span>
            <ArrowSquareOut size={12} weight="bold" />
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-2 font-mono text-[11px] text-[#9CA3AF] tabular-nums">
        {domain.age_days != null && (
          <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1">
            Age {domain.age_days.toLocaleString()}d
          </span>
        )}
        <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1">
          SPF {domain.has_spf ? "✓" : "✕"}
        </span>
        <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1">
          DMARC {domain.has_dmarc ? "✓" : "✕"}
        </span>
        <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1">
          Wayback {domain.wayback_archived ? domain.wayback_first_seen || "✓" : "✕"}
        </span>
        {domain.registrar && (
          <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1">
            {domain.registrar}
          </span>
        )}
      </div>

      {domain.flags.length > 0 && (
        <ul className="space-y-1.5 border-t border-white/[0.07] pt-3 text-xs leading-relaxed text-[#D1D5DB]">
          {domain.flags.map((flag, i) => (
            <li key={i}>• {flag}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
