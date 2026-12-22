"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUp,
  FilePdf,
  Image as ImageIcon,
  Paperclip,
  Scan,
  Waveform,
  X,
} from "@phosphor-icons/react";
import type { SampleCase } from "@/lib/types";

interface IntakeComposerProps {
  samples: SampleCase[];
  isRunning: boolean;
  onRunText: (payload: { text?: string; url?: string; sample_id?: string }) => void;
  onRunMedia: (file: File, caption: string, sourceUrl: string) => void;
  onRunSampleImage: () => void;
}

const URL_ONLY_RE = /^https?:\/\/\S+$/i;
const BARE_SOCIAL_URL_RE = /^(?:www\.|mobile\.)?(?:x\.com|twitter\.com|reddit\.com|youtube\.com|youtu\.be)\/\S+$/i;

const SHORT_SAMPLE_NAMES: Record<string, string> = {
  "mangled-health-forward": "Health forward",
  "fabricated-retracted-slop": "Fake DOIs",
  "verified-science": "CRISPR fact",
  "satire-news-url": "The Onion",
};

export function IntakeComposer({
  samples,
  isRunning,
  onRunText,
  onRunMedia,
  onRunSampleImage,
}: IntakeComposerProps) {
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const canSubmit = !isRunning && (Boolean(input.trim()) || Boolean(file));

  const submit = () => {
    if (!canSubmit) return;
    const trimmed = input.trim();
    if (file) {
      const normalizedUrl = URL_ONLY_RE.test(trimmed)
        ? trimmed
        : BARE_SOCIAL_URL_RE.test(trimmed)
          ? `https://${trimmed}`
          : "";
      onRunMedia(file, normalizedUrl ? "" : trimmed, normalizedUrl);
      return;
    }
    if (URL_ONLY_RE.test(trimmed)) {
      onRunText({ url: trimmed });
    } else if (BARE_SOCIAL_URL_RE.test(trimmed)) {
      onRunText({ url: `https://${trimmed}` });
    } else {
      onRunText({ text: trimmed });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3.5">
      <motion.div
        animate={{
          transform: dragging ? "scale(1.015)" : "scale(1)",
        }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className={isRunning ? "portal-beam" : "portal-beam-idle"}
      >
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className="relative overflow-hidden rounded-[17px] bg-[#0D1017]/95 backdrop-blur-xl"
        >
          {/* Optical Laser Sweep during Active Scan */}
          {isRunning && (
            <div
              aria-hidden="true"
              className="laser-sweep pointer-events-none absolute inset-x-0 top-0 z-20 h-14 bg-gradient-to-b from-transparent via-[#38BDF8]/18 to-transparent border-b border-[#38BDF8]/55"
            />
          )}

          {/* Drag Crosshair Reticles */}
          {dragging && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-2 z-20 rounded-xl border border-dashed border-[#38BDF8]/70" />
          )}

          <textarea
            aria-label="Claim, URL, or caption"
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Drop a claim, link, image, audio clip, or PDF…"
            className="w-full resize-none bg-transparent px-4 pt-4 pb-2 text-[15px] leading-relaxed text-[#F5F5F7] placeholder:text-[#6B7280] focus:outline-none"
          />

          {file && (
            <div className="px-4 pb-2">
              <span className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-[#F5F5F7]">
                {file.type.startsWith("image/") ? (
                  <ImageIcon size={14} weight="bold" className="text-[#38BDF8]" />
                ) : file.type.startsWith("audio/") ? (
                  <Waveform size={14} weight="bold" className="text-[#A855F7]" />
                ) : (
                  <FilePdf size={14} weight="bold" className="text-[#F43F5E]" />
                )}
                <span className="max-w-[240px] truncate">{file.name}</span>
                <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                  {(file.size / 1024).toFixed(0)}KB
                </span>
                <button
                  type="button"
                  aria-label="Remove file"
                  onClick={() => setFile(null)}
                  className="text-[#9CA3AF] hover:text-white"
                >
                  <X size={13} weight="bold" />
                </button>
              </span>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-white/[0.07] px-3 py-2.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="pressable inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white"
            >
              <Paperclip size={15} weight="bold" />
              <span>Attach</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,audio/*,.pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />

            <div className="flex items-center gap-2.5">
              <kbd className="hidden rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-[#6B7280] sm:inline-block">
                ⌘↵
              </kbd>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={submit}
                className="pressable inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#07080B] hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
              >
                <span>{isRunning ? "Scanning" : "Test"}</span>
                <ArrowUp size={13} weight="bold" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Staggered Portal Preset Chips */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {samples.map((s, i) => (
          <motion.button
            key={s.id}
            type="button"
            disabled={isRunning}
            initial={{ opacity: 0, transform: "translateY(6px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)" }}
            transition={{ duration: 0.28, delay: i * 0.04, ease: [0.23, 1, 0.32, 1] }}
            onClick={() => {
              setFile(null);
              setInput(s.input_type === "url" ? s.url || "" : s.text || "");
              onRunText({ sample_id: s.id });
            }}
            className="pressable rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1 text-xs font-medium text-[#9CA3AF] backdrop-blur-sm hover:border-white/25 hover:bg-white/[0.07] hover:text-white disabled:opacity-35"
          >
            {SHORT_SAMPLE_NAMES[s.id] || s.label}
          </motion.button>
        ))}
        <motion.button
          type="button"
          disabled={isRunning}
          initial={{ opacity: 0, transform: "translateY(6px)" }}
          animate={{ opacity: 1, transform: "translateY(0px)" }}
          transition={{ duration: 0.28, delay: 0.18, ease: [0.23, 1, 0.32, 1] }}
          onClick={() => {
            setFile(null);
            setInput("");
            onRunSampleImage();
          }}
          className="pressable inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1 text-xs font-medium text-[#9CA3AF] backdrop-blur-sm hover:border-white/25 hover:bg-white/[0.07] hover:text-white disabled:opacity-35"
        >
          <Scan size={13} weight="bold" className="text-[#A855F7]" />
          <span>Tamper image</span>
        </motion.button>
      </div>
    </div>
  );
}
