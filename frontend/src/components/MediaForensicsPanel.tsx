"use client";

import { useState } from "react";
import { ArrowsHorizontal } from "@phosphor-icons/react";
import type { MediaForensics } from "@/lib/types";

interface MediaForensicsPanelProps {
  media: MediaForensics;
}

export function MediaForensicsPanel({ media }: MediaForensicsPanelProps) {
  const [split, setSplit] = useState(50);

  const hasComparison =
    media.media_type === "image" &&
    Boolean(media.original_preview_data_url) &&
    Boolean(media.ela_heatmap_data_url);

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white">
      {/* Interactive clip-path wipe slider (Original ↔ ELA Tamper Heatmap) */}
      {hasComparison && (
        <div className="relative select-none bg-[#111111]">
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

            {/* Vertical Wipe Divider */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-px bg-white/90"
              style={{ left: `${split}%` }}
            >
              <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#E7E5E0] bg-white text-[#111111] shadow-sm">
                <ArrowsHorizontal size={14} weight="bold" />
              </div>
            </div>

            {/* Corner tags */}
            <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-black/65 px-2 py-0.5 font-mono text-[10px] font-medium text-white">
              Original
            </span>
            <span className="pointer-events-none absolute top-3 right-3 rounded-md bg-black/65 px-2 py-0.5 font-mono text-[10px] font-medium text-white">
              Heatmap
            </span>

            {/* Invisible accessible range control */}
            <input
              type="range"
              min={0}
              max={100}
              value={split}
              onChange={(e) => setSplit(Number(e.target.value))}
              aria-label="Compare original and heatmap"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
        </div>
      )}

      {/* Audio Spectrogram */}
      {media.media_type === "audio" && media.spectrogram_data_url && (
        <div className="bg-[#111111]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={media.spectrogram_data_url}
            alt="Audio spectrogram"
            className="w-full object-cover"
          />
        </div>
      )}

      {/* Compact Forensic Metrics & Findings */}
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#5C5A54] tabular-nums">
          <span className="font-sans text-xs font-semibold text-[#111111]">{media.filename}</span>
          <span className="text-[#D4D1C9]">·</span>
          <span>{media.summary_specs}</span>
          {media.c2pa_detected && (
            <span className="rounded bg-[#F3EEFE] px-2 py-0.5 text-[#5B21B6]">C2PA</span>
          )}
          {media.ela_peak_diff != null && (
            <span className="rounded bg-[#F4F3EF] px-2 py-0.5">ELA peak {media.ela_peak_diff}</span>
          )}
          {media.vit_ai_score != null && (
            <span className="rounded bg-[#F3EEFE] px-2 py-0.5 text-[#5B21B6]">
              AI {Math.round(media.vit_ai_score * 100)}%
            </span>
          )}
        </div>

        <ul className="space-y-1.5 text-xs leading-relaxed text-[#292825]">
          {media.forensic_signals.map((sig, i) => (
            <li key={i}>• {sig}</li>
          ))}
        </ul>

        <div className="border-t border-[#F1F0EC] pt-3 font-mono text-[11px] text-[#8A877F] break-all">
          SHA-256 {media.sha256}
        </div>
      </div>
    </section>
  );
}
