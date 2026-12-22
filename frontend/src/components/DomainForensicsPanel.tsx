"use client";

import { ArrowSquareOut } from "@phosphor-icons/react";
import type { DomainForensics } from "@/lib/types";

interface DomainForensicsPanelProps {
  domain: DomainForensics;
}

export function DomainForensicsPanel({ domain }: DomainForensicsPanelProps) {
  const riskClass =
    domain.risk_level === "high"
      ? "bg-[#FDEBEC] text-[#9F1239] border-[#F8C4CC]"
      : domain.risk_level === "medium"
        ? "bg-[#FBF3DB] text-[#8A5600] border-[#F2D99B]"
        : "bg-[#EDF6F0] text-[#1D5E3A] border-[#C5E4D1]";

  return (
    <section className="rounded-2xl border border-[#E7E5E0] bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-sm font-semibold text-[#111111]">{domain.domain}</span>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${riskClass}`}>
            {domain.risk_level}
          </span>
        </div>

        {domain.wayback_url && (
          <a
            href={domain.wayback_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] underline decoration-[#D4D1C9] underline-offset-4 hover:decoration-[#111111]"
          >
            <span>Wayback</span>
            <ArrowSquareOut size={12} weight="bold" />
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-2 font-mono text-[11px] text-[#5C5A54] tabular-nums">
        {domain.age_days != null && (
          <span className="rounded-md bg-[#F4F3EF] px-2.5 py-1">
            Age {domain.age_days.toLocaleString()}d
          </span>
        )}
        <span className="rounded-md bg-[#F4F3EF] px-2.5 py-1">
          SPF {domain.has_spf ? "✓" : "✕"}
        </span>
        <span className="rounded-md bg-[#F4F3EF] px-2.5 py-1">
          DMARC {domain.has_dmarc ? "✓" : "✕"}
        </span>
        <span className="rounded-md bg-[#F4F3EF] px-2.5 py-1">
          Wayback {domain.wayback_archived ? domain.wayback_first_seen || "✓" : "✕"}
        </span>
        {domain.registrar && (
          <span className="rounded-md bg-[#F4F3EF] px-2.5 py-1">{domain.registrar}</span>
        )}
      </div>

      {domain.flags.length > 0 && (
        <ul className="space-y-1.5 border-t border-[#F1F0EC] pt-3 text-xs leading-relaxed text-[#292825]">
          {domain.flags.map((flag, i) => (
            <li key={i}>• {flag}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
