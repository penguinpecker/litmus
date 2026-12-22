"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUp,
  FilePdf,
  Image as ImageIcon,
  Paperclip,
  Scan,
  UploadSimple,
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

const TYPEWRITER_PROMPTS = [
  "Paste an X or news link to verify breaking claims…",
  "Drop a photo or screenshot to detect AI generation…",
  "Check inline DOIs for fabricated or retracted papers…",
  "Upload a voice clip to inspect synthetic audio floors…",
];

export function IntakeComposer({
  samples,
  isRunning,
  onRunText,
  onRunMedia,
  onRunSampleImage,
}: IntakeComposerProps) {
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [promptIdx, setPromptIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Live animated ghost typewriter inside empty unfocused composer
  useEffect(() => {
    if (input || focused || file || isRunning) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setCharIdx(TYPEWRITER_PROMPTS[0].length);
      return;
    }

    const full = TYPEWRITER_PROMPTS[promptIdx];
    const delay = deleting ? 22 : charIdx === full.length ? 1800 : 38;
    const t = setTimeout(() => {
      if (!deleting && charIdx < full.length) {
        setCharIdx((c) => c + 1);
      } else if (!deleting && charIdx === full.length) {
        setDeleting(true);
      } else if (deleting && charIdx > 0) {
        setCharIdx((c) => c - 1);
      } else {
        setDeleting(false);
        setPromptIdx((i) => (i + 1) % TYPEWRITER_PROMPTS.length);
      }
    }, delay);
    return () => clearTimeout(t);
  }, [input, focused, file, isRunning, promptIdx, charIdx, deleting]);

  // Create/revoke live image thumbnail preview when user attaches a photo
  useEffect(() => {
    if (file && file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [file]);

  const canSubmit = !isRunning && (Boolean(input.trim()) || Boolean(file));
  const showGhostTypewriter = !input && !focused && !file && !isRunning;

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
              className="laser-sweep pointer-events-none absolute inset-x-0 top-0 z-20 h-14 border-b border-[#38BDF8]/55 bg-gradient-to-b from-transparent via-[#38BDF8]/18 to-transparent"
            />
          )}

          {/* Animated Drag-and-Drop Photo Upload Overlay */}
          <AnimatePresence>
            {dragging && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 rounded-[17px] border-2 border-dashed border-[#38BDF8] bg-[#070B14]/92 backdrop-blur-sm"
              >
                <motion.div
                  animate={{ transform: ["translateY(0px)", "translateY(-5px)", "translateY(0px)"] }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC]"
                >
                  <UploadSimple size={20} weight="bold" />
                </motion.div>
                <span className="text-xs font-semibold text-[#F5F5F7]">
                  Drop photo, audio clip, or PDF to run forensic scan
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative">
            {showGhostTypewriter && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-4 text-[15px] leading-relaxed text-[#6B7280]"
              >
                <span>{TYPEWRITER_PROMPTS[promptIdx].slice(0, charIdx)}</span>
                <span className="ml-0.5 inline-block h-[16px] w-[2px] translate-y-[2px] bg-[#38BDF8] animate-pulse" />
              </div>
            )}

            <textarea
              aria-label="Claim, URL, or caption"
              rows={3}
              value={input}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={showGhostTypewriter ? "" : "Ask a question, paste a link, or drop a file…"}
              className="w-full resize-none bg-transparent px-4 pt-4 pb-2 text-[15px] leading-relaxed text-[#F5F5F7] placeholder:text-[#6B7280] focus:outline-none"
            />
          </div>

          {/* Animated Live Attached Media / Photo Upload Preview Chip */}
          <AnimatePresence>
            {file && (
              <motion.div
                initial={{ opacity: 0, transform: "translateY(6px) scale(0.97)" }}
                animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
                exit={{ opacity: 0, transform: "scale(0.96)" }}
                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                className="px-4 pb-2.5"
              >
                <div className="relative inline-flex items-center gap-2.5 overflow-hidden rounded-xl border border-white/12 bg-white/[0.04] p-1.5 pr-2.5 text-xs font-medium text-[#F5F5F7]">
                  {previewUrl ? (
                    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-[#07080B]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewUrl} alt={file.name} className="h-full w-full object-cover" />
                      {isRunning && (
                        <div className="laser-sweep pointer-events-none absolute inset-x-0 top-0 h-3 border-b border-[#38BDF8] bg-[#38BDF8]/30" />
                      )}
                    </div>
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06]">
                      {file.type.startsWith("image/") ? (
                        <ImageIcon size={15} weight="bold" className="text-[#38BDF8]" />
                      ) : file.type.startsWith("audio/") ? (
                        <Waveform size={15} weight="bold" className="text-[#A855F7]" />
                      ) : (
                        <FilePdf size={15} weight="bold" className="text-[#F43F5E]" />
                      )}
                    </span>
                  )}

                  <div className="flex flex-col">
                    <span className="max-w-[220px] truncate text-xs font-medium text-[#F5F5F7]">
                      {file.name}
                    </span>
                    <span className="font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                      {(file.size / 1024).toFixed(0)} KB · {isRunning ? "Scanning bytes…" : "Ready to scan"}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="Remove file"
                    onClick={() => setFile(null)}
                    className="ml-1 rounded p-1 text-[#9CA3AF] hover:bg-white/10 hover:text-white"
                  >
                    <X size={13} weight="bold" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center justify-between border-t border-white/[0.07] px-3 py-2.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="pressable inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white"
            >
              <Paperclip size={15} weight="bold" />
              <span>Attach photo / file</span>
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
