"use client";

import { useState } from "react";
import {
  ArrowSquareOut,
  CheckCircle,
  Hash,
  Scales,
  WarningOctagon,
} from "@phosphor-icons/react";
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

  // Build non-overlapping segments of rawText with highlighted claim spans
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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Inline Redline Text + Citation Audit */}
      <div className="space-y-5 lg:col-span-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Inline Claim Redline
            </h3>
            <span className="text-xs text-[#64748B]">Click any highlighted span to inspect proof</span>
          </div>

          {rawText ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-4 text-[15px] leading-relaxed text-[#1E293B]">
              {segments.length > 0 ? (
                segments.map((seg, i) =>
                  seg.claim ? (
                    <button
                      key={`${seg.claim.id}-${i}`}
                      type="button"
                      onClick={() => setSelectedId(seg.claim!.id)}
                      className={`inline rounded px-1 py-0.5 text-left transition ${
                        VERDICT_META[seg.claim.verdict].highlightClass
                      } ${
                        activeClaim?.id === seg.claim.id
                          ? "ring-2 ring-[#0F172A]/40 ring-offset-1"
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
            <p className="text-sm text-[#64748B]">No textual claims submitted for redlining.</p>
          )}

          {/* Quick Claim Selector Pills */}
          {claims.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {claims.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    activeClaim?.id === c.id
                      ? "border-[#0F172A] bg-[#0F172A] text-white"
                      : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                  }`}
                >
                  Claim {idx + 1}: {VERDICT_META[c.verdict].label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Text Integrity & Citation Registry Audit */}
        {textForensics && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <h3 className="mb-3 text-sm font-semibold text-[#0F172A]">
              Text Integrity &amp; Inline Citation Registry Audit
            </h3>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
                <div className="text-[11px] text-[#64748B]">RoBERTa AI Text</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {textForensics.roberta_ai_score != null
                    ? `${Math.round(textForensics.roberta_ai_score * 100)}%`
                    : "n/a"}
                </div>
              </div>
              <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
                <div className="text-[11px] text-[#64748B]">Clickbait / Urgency</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {Math.round(textForensics.clickbait_score * 100)}%
                </div>
              </div>
              <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
                <div className="text-[11px] text-[#64748B]">Burstiness CV</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {textForensics.burstiness_score.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
                <div className="text-[11px] text-[#64748B]">Hidden Unicode</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {textForensics.invisible_unicode_count}
                </div>
              </div>
              <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
                <div className="text-[11px] text-[#64748B]">Homoglyphs</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {textForensics.homoglyph_count}
                </div>
              </div>
            </div>

            {textForensics.citation_audits.length > 0 && (
              <div className="mt-4 space-y-2">
                <div className="text-xs font-semibold text-[#0F172A]">
                  Verified Inline References (Crossref / OpenAlex / arXiv)
                </div>
                {textForensics.citation_audits.map((c) => (
                  <div
                    key={`${c.kind}-${c.raw}`}
                    className={`rounded-xl border p-3 text-xs ${
                      c.exists === false || c.is_retracted
                        ? "border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D]"
                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold">
                        [{c.kind.toUpperCase()}] {c.raw}
                      </span>
                      <span className="font-semibold">
                        {c.is_retracted
                          ? "RETRACTED"
                          : c.exists === false
                            ? "FABRICATED / NOT FOUND"
                            : c.exists === true
                              ? "VERIFIED IN REGISTRY"
                              : "LINK EXTRACTED"}
                      </span>
                    </div>
                    {c.resolved_title && (
                      <div className="mt-1 font-medium">{c.resolved_title}</div>
                    )}
                    <div className="mt-0.5 opacity-90">{c.note}</div>
                  </div>
                ))}
              </div>
            )}

            {(textForensics.clickbait_triggers.length > 0 || textForensics.ai_slop_signals.length > 0) && (
              <div className="mt-4 space-y-1.5 text-xs text-[#334155]">
                {textForensics.clickbait_triggers.map((t) => (
                  <div key={t} className="flex items-start gap-2">
                    <WarningOctagon size={14} weight="bold" className="mt-0.5 shrink-0 text-[#D97706]" />
                    <span>{t}</span>
                  </div>
                ))}
                {textForensics.ai_slop_signals.map((s) => (
                  <div key={s} className="flex items-start gap-2">
                    <Hash size={14} weight="bold" className="mt-0.5 shrink-0 text-[#6D28D9]" />
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-3 text-[11px] text-[#64748B]">{textForensics.disclaimer}</p>
          </div>
        )}
      </div>

      {/* Right: Selected Claim Evidence Inspector */}
      <div className="lg:col-span-6">
        {activeClaim ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                  VERDICT_META[activeClaim.verdict].badgeClass
                }`}
              >
                {VERDICT_META[activeClaim.verdict].label}
              </span>
              <span className="font-mono text-xs text-[#475569] tabular-nums">
                Confidence {Math.round(activeClaim.confidence * 100)}%
              </span>
            </div>

            <blockquote className="mt-3.5 text-sm font-medium text-[#0F172A]">
              “{activeClaim.claim_text}”
            </blockquote>

            <p className="mt-2.5 text-sm leading-relaxed text-[#334155]">
              {activeClaim.explanation}
            </p>

            {/* Deterministic Numeric Guardrail */}
            {activeClaim.numeric_check.status !== "not_applicable" && (
              <div
                className={`mt-4 rounded-xl border p-3 text-xs ${
                  activeClaim.numeric_check.status === "mismatch"
                    ? "border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]"
                    : activeClaim.numeric_check.status === "passed"
                      ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {activeClaim.numeric_check.status === "passed" ? (
                    <CheckCircle size={15} weight="bold" />
                  ) : (
                    <WarningOctagon size={15} weight="bold" />
                  )}
                  <span>Deterministic Numeric Guardrail: {activeClaim.numeric_check.status.toUpperCase()}</span>
                </div>
                <p className="mt-1">{activeClaim.numeric_check.detail}</p>
              </div>
            )}

            {/* Skeptic Challenge */}
            <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#334155]">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <Scales size={14} weight="bold" />
                <span>Adversarial Skeptic Pass</span>
              </div>
              <p>{activeClaim.skeptic_challenge}</p>
            </div>

            {/* Retrieved Primary Sources */}
            <div className="mt-5">
              <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Retrieved Primary Sources ({activeClaim.sources.length})
              </h4>

              {activeClaim.sources.length === 0 ? (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#475569]">
                  No corroborating entries returned from OpenAlex, PubMed, or Wikipedia for this phrasing.
                </div>
              ) : (
                <div className="space-y-3">
                  {activeClaim.sources.map((src) => (
                    <div
                      key={src.id}
                      className={`rounded-xl border p-3.5 ${
                        src.is_retracted
                          ? "border-[#FECACA] bg-[#FEF2F2]"
                          : "border-[#E2E8F0] bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#0F172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-white">
                            {src.source_type}
                          </span>
                          {src.published_year && (
                            <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                              {src.published_year}
                            </span>
                          )}
                          {src.cited_by_count != null && (
                            <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                              · {src.cited_by_count} citations
                            </span>
                          )}
                          {src.is_retracted && (
                            <span className="rounded bg-[#DC2626] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                              RETRACTED
                            </span>
                          )}
                          {src.nli_entailment != null && src.nli_contradiction != null && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                                src.nli_contradiction >= 0.5
                                  ? "bg-[#FEF2F2] text-[#991B1B]"
                                  : src.nli_entailment >= 0.5
                                    ? "bg-[#ECFDF5] text-[#065F46]"
                                    : "bg-[#F1F5F9] text-[#475569]"
                              }`}
                            >
                              DeBERTa NLI · E:{Math.round(src.nli_entailment * 100)}% / C:{Math.round(src.nli_contradiction * 100)}%
                            </span>
                          )}
                        </div>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                          >
                            <span>Source</span>
                            <ArrowSquareOut size={13} weight="bold" />
                          </a>
                        )}
                      </div>

                      <div className="mt-1.5 text-sm font-medium text-[#0F172A]">{src.title}</div>
                      <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                        {src.verbatim_excerpt}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#64748B]">
            Run an investigation with text or a URL to inspect atomic claims and primary literature side by side.
          </div>
        )}
      </div>
    </div>
  );
}
