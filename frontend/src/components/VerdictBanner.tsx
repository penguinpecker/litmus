"use client";

import { useState } from "react";
import { Check, Copy, Scales } from "@phosphor-icons/react";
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
    setTimeout(() => setCopiedHash(false), 1600);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white">
      {/* Signature 3px Litmus Chromatic Reaction Strip */}
      <div className="h-[3px] w-full" style={{ backgroundColor: meta.barColor }} />

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-[0.04em] ${meta.badgeClass}`}
            >
              {meta.label}
            </span>
            <span className="font-mono text-xs font-medium text-[#5C5A54] tabular-nums">
              {Math.round(result.confidence * 100)}%
            </span>
          </div>

          <button
            type="button"
            onClick={copyHash}
            title="Copy SHA-256 receipt"
            className="pressable inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E0] bg-[#FBFBF9] px-2.5 py-1 font-mono text-[11px] text-[#5C5A54] hover:border-[#D4D1C9] hover:text-[#111111]"
          >
            <span>#{result.dossier_sha256.slice(0, 12)}</span>
            {copiedHash ? (
              <Check size={12} weight="bold" className="text-[#10B981]" />
            ) : (
              <Copy size={12} weight="bold" />
            )}
          </button>
        </div>

        <h2 className="mt-3 max-w-[68ch] text-lg font-semibold tracking-[-0.02em] text-[#111111] leading-snug">
          {result.summary}
        </h2>

        <div className="mt-3.5 flex items-start gap-2 border-t border-[#F1F0EC] pt-3 text-xs leading-relaxed text-[#5C5A54]">
          <Scales size={15} weight="bold" className="mt-0.5 shrink-0 text-[#111111]" />
          <span>{result.skeptic_note}</span>
        </div>
      </div>
    </section>
  );
}
