"use client";

import { useRef, useState } from "react";
import {
  Article,
  FilePdf,
  GlobeHemisphereWest,
  Image as ImageIcon,
  Scan,
  Sparkle,
  UploadSimple,
  Waveform,
} from "@phosphor-icons/react";
import type { SampleCase } from "@/lib/types";

type IntakeTab = "text" | "url" | "media";

interface IntakeComposerProps {
  samples: SampleCase[];
  isRunning: boolean;
  onRunText: (payload: { text?: string; url?: string; sample_id?: string }) => void;
  onRunMedia: (file: File, caption: string, sourceUrl: string) => void;
  onRunSampleImage: () => void;
}

export function IntakeComposer({
  samples,
  isRunning,
  onRunText,
  onRunMedia,
  onRunSampleImage,
}: IntakeComposerProps) {
  const [tab, setTab] = useState<IntakeTab>("text");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRunning) return;
    if (tab === "text" && text.trim()) {
      onRunText({ text: text.trim(), url: url.trim() || undefined });
    } else if (tab === "url" && url.trim()) {
      onRunText({ url: url.trim() });
    } else if (tab === "media" && mediaFile) {
      onRunMedia(mediaFile, caption, mediaUrl);
    }
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-3.5">
        <div role="tablist" aria-label="Evidence input mode" className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "text"}
            onClick={() => setTab("text")}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              tab === "text"
                ? "bg-[#0F172A] text-white"
                : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            }`}
          >
            <Article size={16} weight="bold" />
            <span>Claim / Forward / Text</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "url"}
            onClick={() => setTab("url")}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              tab === "url"
                ? "bg-[#0F172A] text-white"
                : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            }`}
          >
            <GlobeHemisphereWest size={16} weight="bold" />
            <span>News URL Audit</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "media"}
            onClick={() => setTab("media")}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              tab === "media"
                ? "bg-[#0F172A] text-white"
                : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            }`}
          >
            <ImageIcon size={16} weight="bold" />
            <span>Image / Audio / PDF</span>
          </button>
        </div>

        <button
          type="button"
          disabled={isRunning}
          onClick={onRunSampleImage}
          className="flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] transition hover:bg-[#F1F5F9] disabled:opacity-50 active:scale-[0.98]"
        >
          <Scan size={15} weight="bold" className="text-[#1D4ED8]" />
          <span>Test Live ELA Tamper Image</span>
        </button>
      </div>

      {/* Form Surface */}
      <form onSubmit={handleSubmit} className="p-5">
        {tab === "text" && (
          <div className="space-y-4">
            <div>
              <label htmlFor="claim-input" className="mb-1.5 block text-sm font-medium text-[#0F172A]">
                Paste viral post, WhatsApp forward, AI-generated excerpt, or article text
              </label>
              <textarea
                id="claim-input"
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Example: A 2024 Harvard study 100% proves lemon water cures cancer in 14 days... (include DOIs or links to verify citations)"
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label htmlFor="optional-url" className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Optional source URL (runs RDAP domain age, DMARC & Wayback checks)
                </label>
                <input
                  id="optional-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example-news-site.com/article"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isRunning || !text.trim()}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98] whitespace-nowrap"
              >
                <Sparkle size={16} weight="bold" />
                <span>{isRunning ? "Running Forensics…" : "Verify Evidence"}</span>
              </button>
            </div>
          </div>
        )}

        {tab === "url" && (
          <div className="space-y-4">
            <div>
              <label htmlFor="news-url" className="mb-1.5 block text-sm font-medium text-[#0F172A]">
                Article or website URL to audit
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id="news-url"
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isRunning || !url.trim()}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98] whitespace-nowrap"
                >
                  <GlobeHemisphereWest size={16} weight="bold" />
                  <span>{isRunning ? "Auditing…" : "Audit Source"}</span>
                </button>
              </div>
              <p className="mt-2 text-xs text-[#475569]">
                Checks RDAP domain registration age, DNS SPF/DMARC, Wayback Machine archive history, scrapes article claims, and verifies them against OpenAlex, PubMed, and Wikipedia.
              </p>
            </div>
          </div>
        )}

        {tab === "media" && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#0F172A]">
                Upload image/screenshot (ELA heatmap + C2PA/EXIF + FFT), WAV/MP3 audio (STFT spectrogram), or PDF document
              </label>
              <div
                onClick={() => fileRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] px-4 py-7 text-center transition hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/40"
              >
                <div className="flex items-center gap-3 text-[#475569]">
                  <ImageIcon size={20} weight="bold" />
                  <Waveform size={20} weight="bold" />
                  <FilePdf size={20} weight="bold" />
                </div>
                <p className="text-sm font-medium text-[#0F172A]">
                  {mediaFile ? mediaFile.name : "Click to select an image, audio clip, or PDF (max 15 MB)"}
                </p>
                <p className="text-xs text-[#475569]">
                  {mediaFile
                    ? `${(mediaFile.size / 1024).toFixed(1)} KB ready for local forensic inspection`
                    : "PNG, JPG, WEBP, WAV, MP3, or PDF"}
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,audio/*,.pdf"
                  className="hidden"
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="media-caption" className="mb-1 block text-xs font-medium text-[#475569]">
                  Optional caption or claim accompanying this media
                </label>
                <input
                  id="media-caption"
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What claim is this image/audio being shared with?"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="media-source-url" className="mb-1 block text-xs font-medium text-[#475569]">
                  Optional source URL
                </label>
                <input
                  id="media-source-url"
                  type="url"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isRunning || !mediaFile}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
              >
                <UploadSimple size={16} weight="bold" />
                <span>{isRunning ? "Inspecting File…" : "Run Media Forensics"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Quick Real-World Test Cases */}
        {samples.length > 0 && (
          <div className="mt-5 border-t border-[#E2E8F0] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-[#475569]">
                Load a live forensic test case
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {samples.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => {
                    if (s.input_type === "url" && s.url) {
                      setTab("url");
                      setUrl(s.url);
                      onRunText({ sample_id: s.id });
                    } else {
                      setTab("text");
                      setText(s.text || "");
                      setUrl("");
                      onRunText({ sample_id: s.id });
                    }
                  }}
                  className="flex flex-col items-start rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-left transition hover:border-[#94A3B8] hover:bg-white disabled:opacity-50"
                >
                  <span className="text-xs font-semibold text-[#0F172A]">{s.label}</span>
                  <span className="mt-0.5 text-[11px] text-[#475569] line-clamp-1">{s.category}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
