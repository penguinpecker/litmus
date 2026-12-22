"use client";

import { useState } from "react";
import { ArrowSquareOut, CheckCircle, WarningOctagon } from "@phosphor-icons/react";
import type { ClaimAnalysis, TextForensics } from "@/lib/types";
import { VERDICT_META } from "./verdictStyles";

interface InlineRedlineViewProps {
  rawText: string;
  claims: ClaimAnalysis[];
  textForensics?: TextForensics | null;
}

export function InlineRedlineView({
  rawText,
  claims,
  textForensics,
}: InlineRedlineViewProps) {
  const [selectedId, setSelectedId] = useState<string>(claims[0]?.id || "");
  const activeClaim = claims.find((c) => c.id === selectedId) || claims[0] || null;

  const sortedClaims = [...claims].sort((a, b) => a.start_char - b.start_char);
  const segments: Array<{ text: string; claim?: ClaimAnalysis }> = [];
  let cursor = 0;

  for (const c of sortedClaims) {
    if (c.start_char >= cursor && c.end_char <= rawText.length && c.end_char > c.start_char) {
      if (c.start_char > cursor) {
        segments.push({ text: rawText.slice(cursor, c.start_char) });
      }
      segments.push({ text: rawText.slice(c.start_char, c.end_char), claim: c });
      cursor = c.end_char;
    }
  }
  if (cursor < rawText.length) {
    segments.push({ text: rawText.slice(cursor) });
  }

  return (
    <div className="grid grid-cols-1 divide-y divide-[#E7E5E0] overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      {/* Left: Redlined Document + Inline Citation Badges */}
      <div className="space-y-4 p-5 lg:col-span-6">
        {rawText ? (
          <div className="text-[15px] leading-[1.7] text-[#292825]">
            {segments.length > 0 ? (
              segments.map((seg, i) =>
                seg.claim ? (
                  <button
                    key={`${seg.claim.id}-${i}`}
                    type="button"
                    onClick={() => setSelectedId(seg.claim!.id)}
                    className={`inline rounded px-1 py-0.5 text-left transition-colors ${
                      VERDICT_META[seg.claim.verdict].highlightClass
                    } ${
                      activeClaim?.id === seg.claim.id
                        ? "ring-2 ring-[#111111]/35 ring-offset-1"
                        : ""
                    }`}
                  >
                    {seg.text}
                  </button>
                ) : (
                  <span key={i}>{seg.text}</span>
                )
              )
            ) : (
              <p>{rawText}</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-[#8A877F]">No text claims</p>
        )}

        {claims.length > 1 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {claims.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`pressable rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  activeClaim?.id === c.id
                    ? "border-[#111111] bg-[#111111] text-white"
                    : "border-[#E7E5E0] bg-[#FBFBF9] text-[#5C5A54] hover:text-[#111111]"
                }`}
              >
                #{idx + 1} · {VERDICT_META[c.verdict].label}
              </button>
            ))}
          </div>
        )}

        {/* Compact Inline Signals & Citation Audit */}
        {textForensics && (
          <div className="space-y-3 border-t border-[#F1F0EC] pt-4">
            <div className="flex flex-wrap gap-2 font-mono text-[11px] text-[#5C5A54] tabular-nums">
              {textForensics.roberta_ai_score != null && (
                <span className="rounded-md bg-[#F4F3EF] px-2 py-0.5">
                  AI prose {Math.round(textForensics.roberta_ai_score * 100)}%
                </span>
              )}
              <span className="rounded-md bg-[#F4F3EF] px-2 py-0.5">
                Urgency {Math.round(textForensics.clickbait_score * 100)}%
              </span>
              {textForensics.invisible_unicode_count > 0 && (
                <span className="rounded-md bg-[#FDEBEC] px-2 py-0.5 text-[#9F1239]">
                  Hidden Unicode {textForensics.invisible_unicode_count}
                </span>
              )}
              {textForensics.homoglyph_count > 0 && (
                <span className="rounded-md bg-[#FDEBEC] px-2 py-0.5 text-[#9F1239]">
                  Homoglyphs {textForensics.homoglyph_count}
                </span>
              )}
            </div>

            {textForensics.citation_audits.length > 0 && (
              <div className="space-y-1.5">
                {textForensics.citation_audits.map((c) => (
                  <div
                    key={`${c.kind}-${c.raw}`}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                      c.exists === false || c.is_retracted
                        ? "border-[#F8C4CC] bg-[#FDEBEC] text-[#9F1239]"
                        : "border-[#E7E5E0] bg-[#FBFBF9] text-[#111111]"
                    }`}
                  >
                    <span className="truncate font-mono text-[11px] font-medium">
                      {c.raw}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] font-semibold uppercase">
                      {c.is_retracted
                        ? "Retracted"
                        : c.exists === false
                          ? "Fabricated"
                          : c.exists === true
                            ? "Valid"
                            : "Link"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Selected Claim Evidence Sheet */}
      <div className="p-5 lg:col-span-6">
        {activeClaim ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] ${
                  VERDICT_META[activeClaim.verdict].badgeClass
                }`}
              >
                {VERDICT_META[activeClaim.verdict].label}
              </span>
              <span className="font-mono text-xs text-[#8A877F] tabular-nums">
                {Math.round(activeClaim.confidence * 100)}%
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#111111]">
              {activeClaim.explanation}
            </p>

            {activeClaim.numeric_check.status !== "not_applicable" && (
              <div
                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                  activeClaim.numeric_check.status === "mismatch"
                    ? "border-[#F2D99B] bg-[#FBF3DB] text-[#8A5600]"
                    : activeClaim.numeric_check.status === "passed"
                      ? "border-[#C5E4D1] bg-[#EDF6F0] text-[#1D5E3A]"
                      : "border-[#E7E5E0] bg-[#FBFBF9] text-[#5C5A54]"
                }`}
              >
                {activeClaim.numeric_check.status === "passed" ? (
                  <CheckCircle size={14} weight="bold" className="mt-0.5 shrink-0" />
                ) : (
                  <WarningOctagon size={14} weight="bold" className="mt-0.5 shrink-0" />
                )}
                <span>{activeClaim.numeric_check.detail}</span>
              </div>
            )}

            <p className="text-xs leading-relaxed text-[#5C5A54]">
              {activeClaim.skeptic_challenge}
            </p>

            {/* Primary Sources */}
            {activeClaim.sources.length > 0 && (
              <div className="divide-y divide-[#F1F0EC] border-t border-[#F1F0EC] pt-2">
                {activeClaim.sources.map((src) => (
                  <div key={src.id} className="py-3 first:pt-2 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#111111] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-white">
                          {src.source_type}
                        </span>
                        {src.published_year && (
                          <span className="font-mono text-[11px] text-[#8A877F] tabular-nums">
                            {src.published_year}
                          </span>
                        )}
                        {src.is_retracted && (
                          <span className="rounded bg-[#E11D48] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                            RETRACTED
                          </span>
                        )}
                        {src.nli_entailment != null && (
                          <span className="font-mono text-[10px] text-[#5C5A54] tabular-nums">
                            match {Math.round(src.nli_entailment * 100)}%
                          </span>
                        )}
                      </div>
                      {src.url && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#111111] underline decoration-[#D4D1C9] underline-offset-4 hover:decoration-[#111111]"
                        >
                          <span>Open</span>
                          <ArrowSquareOut size={12} weight="bold" />
                        </a>
                      )}
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#111111]">{src.title}</div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#5C5A54]">
                      {src.verbatim_excerpt}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
