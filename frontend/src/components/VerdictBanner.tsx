"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Copy, Scales } from "@phosphor-icons/react";
import type { InvestigationResult } from "@/lib/types";
import { VERDICT_META } from "./verdictStyles";

interface VerdictBannerProps {
  result: InvestigationResult;
}

export function VerdictBanner({ result }: VerdictBannerProps) {
  const [copiedHash, setCopiedHash] = useState(false);
  const counterRef = useRef<HTMLSpanElement>(null);
  const meta = VERDICT_META[result.overall_verdict];
  const isMediaPrimary =
    (result.input_type === "image" || result.input_type === "audio") &&
    result.claims.length === 0;
  const displayLabel = isMediaPrimary
    ? result.overall_verdict === "SYNTHETIC"
      ? "AI-Generated"
      : result.overall_verdict === "VERIFIED"
        ? "Not AI · Authentic"
        : result.overall_verdict === "MANGLED"
          ? "Manipulated"
          : meta.label
    : meta.label;

  // Smooth rolling tabular confidence counter directly on DOM node (zero React re-renders)
  useEffect(() => {
    const el = counterRef.current;
    if (!el) return;
    const target = Math.round(result.confidence * 100);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      el.textContent = `${target}%`;
      return;
    }
    const start = performance.now();
    const duration = 520;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = `${Math.round(eased * target)}%`;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [result.id, result.confidence]);

  const copyHash = async () => {
    await navigator.clipboard.writeText(result.dossier_sha256);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1600);
  };

  return (
    <motion.section
      key={result.id}
      initial={{ opacity: 0, transform: "translateY(10px) scale(0.985)" }}
      animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
      transition={{ duration: 0.36, ease: [0.23, 1, 0.32, 1] }}
      className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0D1017]/88 backdrop-blur-xl"
      style={{
        boxShadow: `0 0 60px -24px ${meta.glowRgba}`,
      }}
    >
      {/* Signature Animated Chromatic Litmus Reaction Strip (clip-path laser wipe) */}
      <motion.div
        initial={{ clipPath: "inset(0 100% 0 0)" }}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        transition={{ duration: 0.62, ease: [0.23, 1, 0.32, 1] }}
        className="h-[3px] w-full"
        style={{
          backgroundColor: meta.barColor,
          boxShadow: `0 0 18px ${meta.barColor}`,
        }}
      />

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-[0.06em] ${meta.badgeClass}`}
            >
              {displayLabel}
            </span>
            <span
              ref={counterRef}
              className="font-mono text-sm font-semibold text-[#F5F5F7] tabular-nums"
            >
              {Math.round(result.confidence * 100)}%
            </span>
          </div>

          <button
            type="button"
            onClick={copyHash}
            title="Copy SHA-256 receipt"
            className="pressable inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-[#9CA3AF] hover:border-white/25 hover:text-white"
          >
            <span>#{result.dossier_sha256.slice(0, 12)}</span>
            {copiedHash ? (
              <Check size={12} weight="bold" className="text-[#10B981]" />
            ) : (
              <Copy size={12} weight="bold" />
            )}
          </button>
        </div>

        <h2 className="mt-3 max-w-[68ch] text-lg font-semibold tracking-[-0.02em] text-[#F5F5F7] leading-snug">
          {result.summary}
        </h2>

        <div className="mt-3.5 flex items-start gap-2 border-t border-white/[0.07] pt-3 text-xs leading-relaxed text-[#9CA3AF]">
          <Scales size={15} weight="bold" className="mt-0.5 shrink-0 text-[#E5E7EB]" />
          <span>{result.skeptic_note}</span>
        </div>
      </div>
    </motion.section>
  );
}
