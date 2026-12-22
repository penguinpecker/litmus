"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Fingerprint,
  Scales,
  ShieldWarning,
} from "@phosphor-icons/react";
import type { InvestigationResult } from "@/lib/types";
import { VERDICT_META } from "./verdictStyles";

interface VerdictBannerProps {
  result: InvestigationResult;
}

export function VerdictBanner({ result }: VerdictBannerProps) {
  const [copiedHash, setCopiedHash] = useState(false);
  const meta = VERDICT_META[result.overall_verdict];

  const copyHash = async () => {
    await navigator.clipboard.writeText(result.dossier_sha256);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide uppercase ${meta.badgeClass}`}
            >
              <ShieldWarning size={14} weight="bold" />
              {meta.label}
            </span>
            <span className="font-mono text-xs text-[#475569] tabular-nums">
              Confidence {Math.round(result.confidence * 100)}%
            </span>
            <span className="font-mono text-xs text-[#64748B]">
              Engine: {result.provider_used}
            </span>
          </div>

          <h2 className="max-w-[70ch] text-xl font-semibold tracking-tight text-[#0F172A] leading-snug">
            {result.summary}
          </h2>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1.5 lg:items-end">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#475569]">
            <Fingerprint size={15} weight="bold" className="text-[#1D4ED8]" />
            <span>Tamper-Evident Dossier SHA-256</span>
          </div>
          <button
            type="button"
            onClick={copyHash}
            title="Copy full SHA-256 dossier receipt hash"
            className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs text-[#0F172A] transition hover:bg-[#F1F5F9]"
          >
            <span>{result.dossier_sha256.slice(0, 22)}…</span>
            {copiedHash ? (
              <Check size={14} weight="bold" className="text-[#059669]" />
            ) : (
              <Copy size={14} weight="bold" className="text-[#64748B]" />
            )}
          </button>
        </div>
      </div>

      {/* Adversarial Skeptic Audit Strip */}
      <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <Scales size={18} weight="bold" className="mt-0.5 shrink-0 text-[#0F172A]" />
        <div className="text-sm text-[#334155]">
          <span className="font-semibold text-[#0F172A]">Adversarial Skeptic Audit: </span>
          {result.skeptic_note}
        </div>
      </div>
    </section>
  );
}
