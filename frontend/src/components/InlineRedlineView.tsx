"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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
    <div className="grid grid-cols-1 divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D1017]/85 backdrop-blur-xl lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      {/* Left: Redlined Document */}
      <div className="space-y-4 p-5 lg:col-span-6">
        {rawText ? (
          <div className="text-[15px] leading-[1.72] text-[#D1D5DB]">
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
                        ? "ring-2 ring-white/50 ring-offset-1 ring-offset-[#0D1017]"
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
          <p className="text-sm text-[#6B7280]">No text claims</p>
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
                    ? "border-white/40 bg-white text-[#07080B]"
                    : "border-white/10 bg-white/[0.03] text-[#9CA3AF] hover:text-white"
                }`}
              >
                #{idx + 1} · {VERDICT_META[c.verdict].label}
              </button>
            ))}
          </div>
        )}

        {textForensics && (
          <div className="space-y-3 border-t border-white/[0.07] pt-4">
            <div className="flex flex-wrap gap-2 font-mono text-[11px] text-[#9CA3AF] tabular-nums">
              {textForensics.roberta_ai_score != null && (
                <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5">
                  AI prose {Math.round(textForensics.roberta_ai_score * 100)}%
                </span>
              )}
              <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5">
                Urgency {Math.round(textForensics.clickbait_score * 100)}%
              </span>
              {textForensics.invisible_unicode_count > 0 && (
                <span className="rounded-md border border-[#F43F5E]/35 bg-[#F43F5E]/12 px-2 py-0.5 text-[#FDA4AF]">
                  Hidden Unicode {textForensics.invisible_unicode_count}
                </span>
              )}
              {textForensics.homoglyph_count > 0 && (
                <span className="rounded-md border border-[#F43F5E]/35 bg-[#F43F5E]/12 px-2 py-0.5 text-[#FDA4AF]">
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
                        ? "border-[#F43F5E]/40 bg-[#F43F5E]/12 text-[#FDA4AF]"
                        : "border-white/[0.08] bg-white/[0.03] text-[#E5E7EB]"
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

      {/* Right: Animated Claim Evidence Sheet */}
      <div className="p-5 lg:col-span-6">
        <AnimatePresence mode="wait">
          {activeClaim && (
            <motion.div
              key={activeClaim.id}
              initial={{ opacity: 0, filter: "blur(3px)", transform: "translateY(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)", transform: "translateY(0px)" }}
              exit={{ opacity: 0, filter: "blur(2px)" }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.05em] ${
                    VERDICT_META[activeClaim.verdict].badgeClass
                  }`}
                >
                  {VERDICT_META[activeClaim.verdict].label}
                </span>
                <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                  {Math.round(activeClaim.confidence * 100)}%
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[#F5F5F7]">
                {activeClaim.explanation}
              </p>

              {activeClaim.numeric_check.status !== "not_applicable" && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    activeClaim.numeric_check.status === "mismatch"
                      ? "border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FCD34D]"
                      : activeClaim.numeric_check.status === "passed"
                        ? "border-[#10B981]/35 bg-[#10B981]/12 text-[#6EE7B7]"
                        : "border-white/10 bg-white/[0.03] text-[#9CA3AF]"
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

              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                {activeClaim.skeptic_challenge}
              </p>

              {activeClaim.sources.length > 0 && (
                <div className="divide-y divide-white/[0.06] border-t border-white/[0.07] pt-2">
                  {activeClaim.sources.map((src, idx) => (
                    <motion.div
                      key={src.id}
                      initial={{ opacity: 0, transform: "translateY(6px)" }}
                      animate={{ opacity: 1, transform: "translateY(0px)" }}
                      transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.23, 1, 0.32, 1] }}
                      className="py-3 first:pt-2 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#F5F5F7]">
                            {src.source_type}
                          </span>
                          {src.published_year && (
                            <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                              {src.published_year}
                            </span>
                          )}
                          {src.is_retracted && (
                            <span className="rounded bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                              RETRACTED
                            </span>
                          )}
                          {src.nli_entailment != null && (
                            <span className="font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                              match {Math.round(src.nli_entailment * 100)}%
                            </span>
                          )}
                        </div>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#E5E7EB] underline decoration-white/25 underline-offset-4 hover:text-white hover:decoration-white"
                          >
                            <span>Open</span>
                            <ArrowSquareOut size={12} weight="bold" />
                          </a>
                        )}
                      </div>
                      <div className="mt-1 text-xs font-medium text-[#F5F5F7]">{src.title}</div>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                        {src.verbatim_excerpt}
                      </p>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
