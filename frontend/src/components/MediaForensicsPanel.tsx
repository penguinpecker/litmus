"use client";

import { Fingerprint, Image as ImageIcon, ShieldWarning, Waveform } from "@phosphor-icons/react";
import type { MediaForensics } from "@/lib/types";

interface MediaForensicsPanelProps {
  media: MediaForensics;
}

export function MediaForensicsPanel({ media }: MediaForensicsPanelProps) {
  const likelihoodColor =
    media.synthetic_likelihood === "confirmed_metadata"
      ? "bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]"
      : media.synthetic_likelihood === "elevated"
        ? "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]"
        : "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]";

  return (
    <section className="space-y-5 rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#0F172A]">
            {media.media_type === "image" ? (
              <ImageIcon size={20} weight="bold" />
            ) : (
              <Waveform size={20} weight="bold" />
            )}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">{media.filename}</h3>
            <p className="mt-0.5 font-mono text-xs text-[#475569]">{media.summary_specs}</p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase ${likelihoodColor}`}
        >
          <ShieldWarning size={14} weight="bold" />
          Synthetic / Tamper Signal: {media.synthetic_likelihood.replace("_", " ")}
        </span>
      </div>

      {/* Image Side-by-Side Original vs ELA Tamper Heatmap */}
      {media.media_type === "image" && media.ela_heatmap_data_url && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {media.original_preview_data_url && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
                <span>Submitted Image</span>
                <span className="font-mono text-[11px]">Baseline</span>
              </div>
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={media.original_preview_data_url}
                  alt="Original uploaded image"
                  className="max-h-80 w-full object-contain"
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
              <span>Error Level Analysis (ELA) Tamper Heatmap</span>
              <span className="font-mono text-[11px] tabular-nums">
                Mean {media.ela_mean_diff} · Peak {media.ela_peak_diff}
              </span>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={media.ela_heatmap_data_url}
                alt="ELA compression anomaly heatmap"
                className="max-h-80 w-full object-contain"
              />
            </div>
            <p className="text-[11px] text-[#64748B]">
              Bright amber/crimson regions indicate areas with higher compression error than surrounding pixels — common in spliced overlays, forged text, or composite edits.
            </p>
          </div>
        </div>
      )}

      {/* Audio Spectrogram */}
      {media.media_type === "audio" && media.spectrogram_data_url && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
            <span>STFT Acoustic Forensics Spectrogram</span>
            <span className="font-mono text-[11px] tabular-nums">
              &gt;7.5kHz Energy Ratio: {media.fft_high_freq_ratio}
            </span>
          </div>
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={media.spectrogram_data_url}
              alt="Audio STFT spectrogram"
              className="w-full object-cover"
            />
          </div>
        </div>
      )}

      {/* Provenance & Metadata Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
            Forensic Findings
          </h4>
          <ul className="space-y-2 text-xs text-[#1E293B]">
            {media.forensic_signals.map((sig, i) => (
              <li key={i} className="leading-relaxed">
                • {sig}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#475569]">
              C2PA Content Credentials &amp; Cryptographic Hash
            </h4>
            <p className="text-xs text-[#1E293B]">{media.c2pa_detail}</p>
            <div className="mt-2 flex items-center gap-1.5 font-mono text-[11px] text-[#475569] break-all">
              <Fingerprint size={14} weight="bold" className="shrink-0 text-[#1D4ED8]" />
              <span>SHA-256: {media.sha256}</span>
            </div>
          </div>

          {media.vit_ai_score != null && (
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F172A]">
                  Open-Source ViT Synthetic Score
                </span>
                <span className="font-mono font-semibold text-[#5B21B6] tabular-nums">
                  {Math.round(media.vit_ai_score * 100)}% artificial
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#6D28D9]"
                  style={{ width: `${Math.round(media.vit_ai_score * 100)}%` }}
                />
              </div>
              {media.vit_model && (
                <div className="mt-1 font-mono text-[10px] text-[#64748B]">{media.vit_model}</div>
              )}
            </div>
          )}

          {media.fft_high_freq_ratio != null && (
            <div className="text-xs text-[#334155]">
              <span className="font-semibold">Spectral High-Freq Ratio:</span>{" "}
              <span className="font-mono tabular-nums">{media.fft_high_freq_ratio}</span>
            </div>
          )}

          {Object.keys(media.exif_metadata).length > 0 && (
            <div>
              <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Extracted EXIF / Container Chunks
              </h4>
              <div className="space-y-1 font-mono text-[11px] text-[#334155]">
                {Object.entries(media.exif_metadata).map(([k, v]) => (
                  <div key={k} className="break-words">
                    <span className="font-semibold text-[#0F172A]">{k}:</span> {v}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
