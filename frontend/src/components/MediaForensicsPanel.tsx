"use client";

import { useEffect, useState } from "react";
import { ArrowsHorizontal } from "@phosphor-icons/react";
import type { MediaForensics } from "@/lib/types";

interface MediaForensicsPanelProps {
  media: MediaForensics;
}

export function MediaForensicsPanel({ media }: MediaForensicsPanelProps) {
  const [split, setSplit] = useState(14);
  const [userDragged, setUserDragged] = useState(false);

  // Subtle one-shot optical sweep on reveal so the comparison slider feels alive
  useEffect(() => {
    setUserDragged(false);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setSplit(52);
      return;
    }
    const start = performance.now();
    const dur = 760;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setSplit(Math.round(14 + eased * 38));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    const timer = setTimeout(() => {
      raf = requestAnimationFrame(step);
    }, 180);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [media.sha256]);

  const hasComparison =
    media.media_type === "image" &&
    Boolean(media.original_preview_data_url) &&
    Boolean(media.ela_heatmap_data_url);

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D1017]/88 backdrop-blur-xl">
      {hasComparison && (
        <div className="relative select-none bg-[#050608]">
          <div className="relative mx-auto flex max-h-[420px] items-center justify-center overflow-hidden">
            {/* Base layer: Heatmap */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={media.ela_heatmap_data_url!}
              alt="ELA tamper heatmap"
              className="max-h-[420px] w-full object-contain"
              draggable={false}
            />

            {/* Clipped top layer: Original */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={media.original_preview_data_url!}
              alt="Original image"
              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              draggable={false}
            />

            {/* Glowing Optical Laser Wipe Line */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#38BDF8]"
              style={{
                left: `${split}%`,
                boxShadow: "0 0 16px rgba(56, 189, 248, 0.9), 0 0 4px #ffffff",
              }}
            >
              <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#38BDF8]/60 bg-[#07080B] text-white shadow-[0_0_20px_rgba(56,189,248,0.5)]">
                <ArrowsHorizontal size={14} weight="bold" />
              </div>
            </div>

            <span className="pointer-events-none absolute top-3 left-3 rounded-md border border-white/10 bg-[#07080B]/75 px-2 py-0.5 font-mono text-[10px] font-medium text-white backdrop-blur-sm">
              Original
            </span>
            <span className="pointer-events-none absolute top-3 right-3 rounded-md border border-[#38BDF8]/30 bg-[#07080B]/75 px-2 py-0.5 font-mono text-[10px] font-medium text-[#7DD3FC] backdrop-blur-sm">
              ELA Heatmap
            </span>

            <input
              type="range"
              min={0}
              max={100}
              value={split}
              onChange={(e) => {
                if (!userDragged) setUserDragged(true);
                setSplit(Number(e.target.value));
              }}
              aria-label="Compare original and heatmap"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
        </div>
      )}

      {media.media_type === "audio" && media.spectrogram_data_url && (
        <div className="bg-[#050608]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={media.spectrogram_data_url}
            alt="Audio spectrogram"
            className="w-full object-cover"
          />
        </div>
      )}

      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#9CA3AF] tabular-nums">
          <span className="font-sans text-xs font-semibold text-[#F5F5F7]">{media.filename}</span>
          <span className="text-white/20">·</span>
          <span>{media.summary_specs}</span>
          {media.c2pa_detected && (
            <span className="rounded border border-[#A855F7]/35 bg-[#A855F7]/15 px-2 py-0.5 text-[#D8B4FE]">
              C2PA
            </span>
          )}
          {media.ela_peak_diff != null && (
            <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5">
              ELA {media.ela_peak_diff}
            </span>
          )}
          {media.vit_ai_score != null && (
            <span
              className={`rounded border px-2 py-0.5 ${
                media.vit_ai_score >= 0.55
                  ? "border-[#A855F7]/35 bg-[#A855F7]/15 text-[#D8B4FE]"
                  : "border-[#10B981]/35 bg-[#10B981]/15 text-[#6EE7B7]"
              }`}
            >
              AI {Math.round(media.vit_ai_score * 100)}%
            </span>
          )}
        </div>

        <ul className="space-y-1.5 text-xs leading-relaxed text-[#D1D5DB]">
          {media.forensic_signals.map((sig, i) => (
            <li key={i}>• {sig}</li>
          ))}
        </ul>

        <div className="border-t border-white/[0.07] pt-3 font-mono text-[11px] text-[#6B7280] break-all">
          SHA-256 {media.sha256}
        </div>
      </div>
    </section>
  );
}
