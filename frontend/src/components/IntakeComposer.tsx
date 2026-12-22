"use client";

import { useRef, useState } from "react";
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

const SHORT_SAMPLE_NAMES: Record<string, string> = {
  "mangled-health-forward": "Health forward",
  "fabricated-retracted-slop": "Fake DOIs",
  "verified-science": "CRISPR fact",
  "satire-news-url": "The Onion URL",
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
      const isUrl = URL_ONLY_RE.test(trimmed);
      onRunMedia(file, isUrl ? "" : trimmed, isUrl ? trimmed : "");
      return;
    }
    if (URL_ONLY_RE.test(trimmed)) {
      onRunText({ url: trimmed });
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
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border bg-white transition-colors ${
          dragging
            ? "border-[#111111] bg-[#F4F3EF]/60"
            : "border-[#E7E5E0] focus-within:border-[#111111] shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
        }`}
      >
        <textarea
          aria-label="Claim, URL, or caption"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Paste a claim, URL, or drop an image, audio clip, or PDF…"
          className="w-full resize-none rounded-t-2xl bg-transparent px-4 pt-4 pb-2 text-[15px] leading-relaxed text-[#111111] placeholder:text-[#8A877F] focus:outline-none"
        />

        {file && (
          <div className="px-4 pb-2">
            <span className="inline-flex items-center gap-2 rounded-lg border border-[#E7E5E0] bg-[#FBFBF9] px-2.5 py-1 text-xs font-medium text-[#111111]">
              {file.type.startsWith("image/") ? (
                <ImageIcon size={14} weight="bold" />
              ) : file.type.startsWith("audio/") ? (
                <Waveform size={14} weight="bold" />
              ) : (
                <FilePdf size={14} weight="bold" />
              )}
              <span className="max-w-[240px] truncate">{file.name}</span>
              <span className="font-mono text-[11px] text-[#8A877F] tabular-nums">
                {(file.size / 1024).toFixed(0)}KB
              </span>
              <button
                type="button"
                aria-label="Remove file"
                onClick={() => setFile(null)}
                className="text-[#8A877F] hover:text-[#111111]"
              >
                <X size={13} weight="bold" />
              </button>
            </span>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#F1F0EC] px-3 py-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="pressable inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#5C5A54] hover:bg-[#F4F3EF] hover:text-[#111111]"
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
          </div>

          <div className="flex items-center gap-2.5">
            <kbd className="hidden rounded border border-[#E7E5E0] bg-[#FBFBF9] px-1.5 py-0.5 font-mono text-[10px] text-[#8A877F] sm:inline-block">
              ⌘↵
            </kbd>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={submit}
              className="pressable inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-semibold text-white hover:bg-[#2A2A28] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <span>{isRunning ? "Testing" : "Test"}</span>
              <ArrowUp size={13} weight="bold" />
            </button>
          </div>
        </div>
      </div>

      {/* Whisper-clean 1-line example chips */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {samples.map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={isRunning}
            onClick={() => {
              setFile(null);
              setInput(s.input_type === "url" ? s.url || "" : s.text || "");
              onRunText({ sample_id: s.id });
            }}
            className="pressable rounded-full border border-[#E7E5E0] bg-white px-3 py-1 text-xs font-medium text-[#5C5A54] hover:border-[#111111] hover:text-[#111111] disabled:opacity-40"
          >
            {SHORT_SAMPLE_NAMES[s.id] || s.label}
          </button>
        ))}
        <button
          type="button"
          disabled={isRunning}
          onClick={() => {
            setFile(null);
            setInput("");
            onRunSampleImage();
          }}
          className="pressable inline-flex items-center gap-1.5 rounded-full border border-[#E7E5E0] bg-white px-3 py-1 text-xs font-medium text-[#5C5A54] hover:border-[#111111] hover:text-[#111111] disabled:opacity-40"
        >
          <Scan size={13} weight="bold" />
          <span>Tamper image</span>
        </button>
      </div>
    </div>
  );
}
