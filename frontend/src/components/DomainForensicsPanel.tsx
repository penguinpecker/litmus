"use client";

import { ArrowSquareOut, GlobeHemisphereWest, WarningOctagon } from "@phosphor-icons/react";
import type { DomainForensics } from "@/lib/types";

interface DomainForensicsPanelProps {
  domain: DomainForensics;
}

export function DomainForensicsPanel({ domain }: DomainForensicsPanelProps) {
  const riskBadge =
    domain.risk_level === "high"
      ? "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
      : domain.risk_level === "medium"
        ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
        : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]";

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#0F172A]">
            <GlobeHemisphereWest size={20} weight="bold" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">{domain.domain}</h3>
            {domain.scraped_title && (
              <p className="mt-0.5 text-xs text-[#475569]">{domain.scraped_title}</p>
            )}
          </div>
        </div>

        <span className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase ${riskBadge}`}>
          Source Risk: {domain.risk_level}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
          <div className="text-[11px] text-[#64748B]">Domain Age (RDAP)</div>
          <div className="mt-1 font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
            {domain.age_days != null ? `${domain.age_days.toLocaleString()} days` : "Unavailable"}
          </div>
          {domain.created_date && (
            <div className="mt-0.5 font-mono text-[11px] text-[#64748B]">Reg: {domain.created_date}</div>
          )}
        </div>

        <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
          <div className="text-[11px] text-[#64748B]">DNS Auth (SPF / DMARC)</div>
          <div className="mt-1 font-mono text-sm font-semibold text-[#0F172A]">
            {domain.has_spf ? "SPF ✓" : "SPF ✕"} · {domain.has_dmarc ? "DMARC ✓" : "DMARC ✕"}
          </div>
        </div>

        <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
          <div className="text-[11px] text-[#64748B]">Wayback Archive</div>
          <div className="mt-1 text-sm font-semibold text-[#0F172A]">
            {domain.wayback_archived ? `Archived (${domain.wayback_first_seen})` : "Not Archived"}
          </div>
          {domain.wayback_url && (
            <a
              href={domain.wayback_url}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] hover:underline"
            >
              <span>Snapshot</span>
              <ArrowSquareOut size={12} weight="bold" />
            </a>
          )}
        </div>

        <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
          <div className="text-[11px] text-[#64748B]">Registrar / Author</div>
          <div className="mt-1 text-xs font-medium text-[#0F172A] line-clamp-2">
            {domain.registrar || domain.author || "Not disclosed"}
          </div>
        </div>
      </div>

      {domain.flags.length > 0 && (
        <div className="mt-4 space-y-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-4">
          {domain.flags.map((flag, i) => (
            <div key={i} className="flex items-start gap-2 text-xs text-[#1E293B]">
              <WarningOctagon size={15} weight="bold" className="mt-0.5 shrink-0 text-[#D97706]" />
              <span>{flag}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
