"use client";

import { useState } from "react";
import { Check, Copy, DownloadSimple, ShareNetwork } from "@phosphor-icons/react";
import type { InvestigationResult } from "@/lib/types";

interface CounterProofPanelProps {
  result: InvestigationResult;
}

type FormatKey = "whatsapp" | "x_post" | "reddit" | "markdown_dossier";

const FORMAT_LABELS: Record<FormatKey, string> = {
  whatsapp: "WhatsApp / Family Reply",
  x_post: "X / Short Post",
  reddit: "Reddit / Forum Breakdown",
  markdown_dossier: "Full Markdown Dossier",
};

export function CounterProofPanel({ result }: CounterProofPanelProps) {
  const [format, setFormat] = useState<FormatKey>("whatsapp");
  const [copied, setCopied] = useState(false);

  const activeText = result.counter_proof[format];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-white">
            <ShareNetwork size={18} weight="bold" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Fight-Back Counter-Proof Generator
            </h3>
            <p className="mt-0.5 text-xs text-[#475569]">
              Copy a concise, source-linked counter-reply to stop viral misinformation in group chats or threads, or export the signed SHA-256 forensic dossier.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadFile(
                result.counter_proof.markdown_dossier,
                `counterproof-${result.id}.md`,
                "text/markdown;charset=utf-8"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition hover:bg-[#F8FAFC] active:scale-[0.98]"
          >
            <DownloadSimple size={14} weight="bold" />
            <span>Export .MD</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                JSON.stringify(result, null, 2),
                `counterproof-${result.id}.json`,
                "application/json;charset=utf-8"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition hover:bg-[#F8FAFC] active:scale-[0.98]"
          >
            <DownloadSimple size={14} weight="bold" />
            <span>Export Signed .JSON</span>
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {(Object.keys(FORMAT_LABELS) as FormatKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFormat(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              format === key
                ? "bg-[#0F172A] text-white"
                : "bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0]"
            }`}
          >
            {FORMAT_LABELS[key]}
          </button>
        ))}
      </div>

      <div className="relative mt-4">
        <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-4 font-mono text-xs leading-relaxed text-[#0F172A]">
          {activeText}
        </pre>

        <button
          type="button"
          onClick={handleCopy}
          className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E40AF] active:scale-[0.98]"
        >
          {copied ? <Check size={14} weight="bold" /> : <Copy size={14} weight="bold" />}
          <span>{copied ? "Copied" : "Copy Reply"}</span>
        </button>
      </div>
    </section>
  );
}
